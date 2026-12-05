import { Client, IMessage } from '@stomp/stompjs';
import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  HazardAlertEvent,
  IssueCategory,
  IssueStatus,
  NotificationItem,
  PotholeRealtimePayload,
  SeverityLevel,
} from '../types/citypulse';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import { mapSupabasePotholeRow } from '../utils/supabaseMappers';

export interface IssueRealtimeEvent {
  issueId: number;
  status: string;
  receivedAt: number;
}

function resolveBrokerUrl(): string | null {
  if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
    return null;
  }
  const explicitWs = import.meta.env.VITE_WS_URL as string | undefined;
  if (explicitWs) {
    return explicitWs;
  }
  const apiBase = import.meta.env.VITE_API_BASE_URL as string | undefined;
  if (apiBase) {
    return `${apiBase.replace(/^http/, 'ws').replace(/\/$/, '')}/ws/native`;
  }
  return null;
}

export class RealtimeClient {
  private client: Client | null = null;
  private supabaseChannel: RealtimeChannel | null = null;

  connect(params: {
    userId?: string | number;
    token?: string | null;
    onNotification?: (item: NotificationItem) => void;
    onIssueUpdate?: (event: IssueRealtimeEvent) => void;
    onHazardAlert?: (alert: HazardAlertEvent) => void;
    onPotholeEvent?: (event: PotholeRealtimePayload) => void;
  }): () => void {
    this.disconnect();

    if (params.token === 'DEMO_TOKEN') {
      return () => {};
    }

    // Primary Realtime: Supabase postgres_changes
    if (isSupabaseConfigured && supabase) {
      const channel = supabase
        .channel(`citypulse-lucknow-realtime-${Date.now()}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'potholes' },
          (payload) => {
            if (payload.eventType === 'INSERT' && payload.new) {
              const pothole = mapSupabasePotholeRow(payload.new as Record<string, unknown>);
              params.onPotholeEvent?.({ event: 'CREATED', pothole });
            } else if (payload.eventType === 'UPDATE' && payload.new) {
              const pothole = mapSupabasePotholeRow(payload.new as Record<string, unknown>);
              params.onPotholeEvent?.({ event: 'UPDATED', pothole });
            } else if (payload.eventType === 'DELETE' && payload.old) {
              const id = Number((payload.old as Record<string, unknown>).id);
              if (!Number.isNaN(id)) {
                params.onPotholeEvent?.({ event: 'DELETED', id });
              }
            }
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'civic_issues' },
          (payload) => {
            const row = (payload.new || payload.old) as Record<string, unknown> | undefined;
            if (!row) return;
            const issueId = Number(row.id);
            const status = String(row.status || 'REPORTED');
            if (!Number.isNaN(issueId)) {
              params.onIssueUpdate?.({ issueId, status, receivedAt: Date.now() });
            }
            if (payload.eventType === 'INSERT' && payload.new && ['HIGH', 'CRITICAL'].includes(String(row.severity || ''))) {
              params.onHazardAlert?.({
                issueId,
                trackingCode: String(row.tracking_code || `LKO-RD-${issueId}`),
                title: String(row.title || 'New Road Hazard'),
                severity: String(row.severity || 'HIGH') as SeverityLevel,
                category: String(row.category || 'OTHER') as IssueCategory,
                status: status as IssueStatus,
                locality: String(row.address_text || 'Lucknow'),
                latitude: Number(row.latitude || 26.854),
                longitude: Number(row.longitude || 80.952),
                addressText: String(row.address_text || 'Lucknow'),
                eventType: 'HAZARD_CREATED',
                timestamp: new Date().toISOString(),
              });
            }
          }
        )
        .subscribe();

      this.supabaseChannel = channel;
      return () => this.disconnect();
    }

    // Optional Legacy STOMP fallback if explicit WS/API URL is configured
    const brokerURL = resolveBrokerUrl();
    if (!brokerURL) {
      return () => {};
    }

    const connectHeaders: Record<string, string> = {};
    if (params.token) {
      connectHeaders.Authorization = `Bearer ${params.token}`;
    }

    const client = new Client({
      brokerURL,
      connectHeaders,
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        if (params.userId && params.onNotification) {
          client.subscribe(`/topic/notifications/${params.userId}`, (frame: IMessage) => {
            try {
              const payload = JSON.parse(frame.body) as NotificationItem;
              params.onNotification?.(payload);
            } catch {
              // ignore malformed frame
            }
          });
        }

        client.subscribe('/topic/issues', (frame: IMessage) => {
          const [rawId, status] = (frame.body || '').split(':', 2);
          const issueId = Number(rawId);
          if (!Number.isNaN(issueId) && status) {
            params.onIssueUpdate?.({
              issueId,
              status,
              receivedAt: Date.now(),
            });
          }
        });

        client.subscribe('/topic/hazards', (frame: IMessage) => {
          try {
            const alert = JSON.parse(frame.body) as HazardAlertEvent;
            params.onHazardAlert?.(alert);
          } catch {
            // ignore malformed frame
          }
        });

        client.subscribe('/topic/potholes', (frame: IMessage) => {
          try {
            const payload = JSON.parse(frame.body) as PotholeRealtimePayload;
            params.onPotholeEvent?.(payload);
          } catch {
            // ignore malformed frame
          }
        });
      },
      onStompError: () => {
        // Silent fallback
      },
      onWebSocketError: () => {
        // Silent fallback
      },
    });

    client.activate();
    this.client = client;

    return () => this.disconnect();
  }

  disconnect(): void {
    if (this.supabaseChannel && supabase) {
      supabase.removeChannel(this.supabaseChannel);
      this.supabaseChannel = null;
    }
    if (this.client) {
      this.client.deactivate();
      this.client = null;
    }
  }
}

export const realtimeClient = new RealtimeClient();
