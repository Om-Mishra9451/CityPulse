import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import { DEMO_USERS } from '../data/demoData';
import { apiClient } from '../services/apiClient';
import { IssueRealtimeEvent, realtimeClient } from '../services/realtimeClient';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';
import {
  HazardAlertEvent,
  NotificationItem,
  PotholeRealtimePayload,
  RoleName,
  UserSummary,
} from '../types/citypulse';

export type SelectedCity = 'Lucknow';

export interface RegisterResult {
  user: UserSummary | null;
  confirmationRequired: boolean;
  message?: string;
}

interface AuthContextValue {
  user: UserSummary | null;
  token: string | null;
  unreadNotifications: number;
  latestNotification: NotificationItem | null;
  lastIssueEvent: IssueRealtimeEvent | null;
  latestHazardAlert: HazardAlertEvent | null;
  lastPotholeEvent: PotholeRealtimePayload | null;
  dismissHazardAlert: () => void;
  selectedCity: SelectedCity;
  setSelectedCity: (city: SelectedCity) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  refreshNotificationsCount: () => Promise<void>;
  login: (email: string, password: string) => Promise<UserSummary>;
  register: (fullName: string, email: string, phoneNumber: string, password: string) => Promise<RegisterResult>;
  quickDemoLogin: (role: RoleName) => Promise<UserSummary>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function maskEmail(email?: string | null): string {
  if (!email || !email.includes('@')) return 'ci***@lucknow.in';
  const [local, domain] = email.split('@');
  return `${local.slice(0, 2)}***@${domain}`;
}

async function resolveSupabaseUserSummary(authUser: SupabaseAuthUser): Promise<UserSummary> {
  const fallbackName =
    (typeof authUser.user_metadata?.full_name === 'string' && authUser.user_metadata.full_name.trim()) ||
    'Lucknow Citizen';

  if (!supabase) {
    return {
      id: authUser.id,
      fullName: fallbackName,
      emailMasked: maskEmail(authUser.email),
      role: 'CITIZEN',
      zoneName: 'Lucknow',
      isActive: true,
    };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, role, zone_id, is_active')
    .eq('id', authUser.id)
    .maybeSingle();

  let zoneName: string | null = 'Lucknow';
  if (profile?.zone_id) {
    const { data: zoneRow } = await supabase
      .from('city_zones')
      .select('name')
      .eq('id', profile.zone_id)
      .maybeSingle();
    if (zoneRow?.name) zoneName = zoneRow.name;
  }

  return {
    id: authUser.id,
    fullName: profile?.full_name || fallbackName,
    emailMasked: maskEmail(authUser.email),
    role: (profile?.role as RoleName) || 'CITIZEN',
    zoneId: profile?.zone_id ?? null,
    zoneName,
    isActive: profile?.is_active ?? true,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserSummary | null>(() => {
    if (isSupabaseConfigured) return null;
    const raw = localStorage.getItem('citypulse_user');
    return raw ? (JSON.parse(raw) as UserSummary) : null;
  });
  const [token, setToken] = useState<string | null>(() => {
    if (isSupabaseConfigured) return null;
    return localStorage.getItem('citypulse_jwt');
  });
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [latestNotification, setLatestNotification] = useState<NotificationItem | null>(null);
  const [lastIssueEvent, setLastIssueEvent] = useState<IssueRealtimeEvent | null>(null);
  const [latestHazardAlert, setLatestHazardAlert] = useState<HazardAlertEvent | null>(null);
  const [lastPotholeEvent, setLastPotholeEvent] = useState<PotholeRealtimePayload | null>(null);
  const [selectedCity, setSelectedCity] = useState<SelectedCity>('Lucknow');
  const [globalSearch, setGlobalSearch] = useState<string>('');

  const persistLegacySession = (newToken: string, newUser: UserSummary) => {
    localStorage.setItem('citypulse_jwt', newToken);
    localStorage.setItem('citypulse_user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  };

  const refreshNotificationsCount = async () => {
    if (!user) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const list = await apiClient.listNotifications();
      setUnreadNotifications(list.filter((n) => !n.isRead).length);
    } catch {
      setUnreadNotifications(0);
    }
  };

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    let mounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const session = data.session;
      if (session?.user) {
        const summary = await resolveSupabaseUserSummary(session.user);
        if (mounted) {
          setToken(session.access_token);
          setUser(summary);
        }
      } else {
        setToken(null);
        setUser(null);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      if (session?.user) {
        setToken(session.access_token);
        resolveSupabaseUserSummary(session.user).then((summary) => {
          if (mounted) setUser(summary);
        });
      } else {
        setToken(null);
        setUser(null);
      }
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    refreshNotificationsCount();
  }, [user?.id]);

  useEffect(() => {
    if (token === 'DEMO_TOKEN') {
      realtimeClient.disconnect();
      return;
    }
    return realtimeClient.connect({
      userId: user?.id,
      token,
      onNotification: (item) => {
        setLatestNotification(item);
        setUnreadNotifications((prev) => prev + (item.isRead ? 0 : 1));
      },
      onIssueUpdate: (event) => {
        setLastIssueEvent(event);
      },
      onHazardAlert: (alert) => {
        setLatestHazardAlert(alert);
      },
      onPotholeEvent: (payload) => {
        setLastPotholeEvent(payload);
      },
    });
  }, [user?.id, token]);

  const login = async (email: string, password: string): Promise<UserSummary> => {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error || !data.user || !data.session) {
        throw new Error(error?.message || 'Invalid email or password.');
      }
      const summary = await resolveSupabaseUserSummary(data.user);
      setToken(data.session.access_token);
      setUser(summary);
      return summary;
    }

    const res = await apiClient.login(email, password);
    persistLegacySession(res.token, res.user);
    return res.user;
  };

  const register = async (
    fullName: string,
    email: string,
    phoneNumber: string,
    password: string
  ): Promise<RegisterResult> => {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim() },
        },
      });
      if (error) {
        throw new Error(error.message);
      }
      if (!data.session || !data.user) {
        return {
          user: null,
          confirmationRequired: true,
          message:
            'Account created! Please check your email inbox to confirm your address before signing in.',
        };
      }
      const summary = await resolveSupabaseUserSummary(data.user);
      setToken(data.session.access_token);
      setUser(summary);
      return { user: summary, confirmationRequired: false };
    }

    const res = await apiClient.register(fullName, email, phoneNumber, password);
    persistLegacySession(res.token, res.user);
    return { user: res.user, confirmationRequired: false };
  };

  const quickDemoLogin = async (role: RoleName): Promise<UserSummary> => {
    const demoUser = DEMO_USERS[role];
    if (isSupabaseConfigured && supabase) {
      throw new Error(
        'Live Supabase Authentication is active. Please register or sign in with your email and password.'
      );
    }
    const res = await apiClient.login(demoUser.email, 'CityPulse@2026');
    persistLegacySession(res.token, res.user);
    return res.user;
  };

  const logout = () => {
    realtimeClient.disconnect();
    if (isSupabaseConfigured && supabase) {
      void supabase.auth.signOut();
    }
    localStorage.removeItem('citypulse_jwt');
    localStorage.removeItem('citypulse_user');
    setToken(null);
    setUser(null);
    setUnreadNotifications(0);
    setLatestNotification(null);
    setLastIssueEvent(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        unreadNotifications,
        latestNotification,
        lastIssueEvent,
        latestHazardAlert,
        lastPotholeEvent,
        dismissHazardAlert: () => setLatestHazardAlert(null),
        selectedCity,
        setSelectedCity,
        globalSearch,
        setGlobalSearch,
        refreshNotificationsCount,
        login,
        register,
        quickDemoLogin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
