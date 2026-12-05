import { isSupabaseConfigured } from './supabaseClient';
import { supabaseDataService } from './supabaseDataService';
import {
  DEMO_DEPARTMENTS,
  DEMO_HOSPITALS,
  DEMO_ISSUES,
  DEMO_NOTIFICATIONS,
  DEMO_POTHOLES,
  DEMO_USERS,
  DEMO_WORKERS,
  DEMO_ZONES,
} from '../data/demoData';
import {
  AiScanResult,
  AnalyticsSummary,
  AuditLogItem,
  BlackspotResponse,
  CityZone,
  CivicIssue,
  Department,
  DuplicateCandidate,
  HospitalItem,
  IssueCategory,
  IssueStatus,
  NewsCategory,
  NewsFeedResponse,
  NotificationItem,
  PotholeRecord,
  PotholeSeverity,
  PotholeStatus,
  PriorityLevel,
  RoleName,
  SeverityLevel,
  UserSummary,
} from '../types/citypulse';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
const TOKEN_KEY = 'citypulse_jwt';
const USER_KEY = 'citypulse_user';
const DEMO_STORE_KEY = 'citypulse_demo_store_v2';

interface DemoStore {
  issues: CivicIssue[];
  departments: Department[];
  zones: CityZone[];
  users: UserSummary[];
  notifications: NotificationItem[];
  auditLogs: AuditLogItem[];
  potholes?: PotholeRecord[];
}

function loadDemoStore(): DemoStore {
  try {
    const raw = localStorage.getItem(DEMO_STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoStore;
      if (!parsed.potholes) {
        parsed.potholes = structuredClone(DEMO_POTHOLES);
      }
      return parsed;
    }
  } catch {
    // ignore corrupted storage
  }
  const initial: DemoStore = {
    issues: structuredClone(DEMO_ISSUES),
    departments: structuredClone(DEMO_DEPARTMENTS),
    zones: structuredClone(DEMO_ZONES),
    users: [...(Object.values(DEMO_USERS) as UserSummary[]), ...DEMO_WORKERS.filter((w) => w.id !== 3)],
    notifications: structuredClone(DEMO_NOTIFICATIONS),
    potholes: structuredClone(DEMO_POTHOLES),
    auditLogs: [
      {
        id: 1,
        actorRole: 'MUNICIPAL_AUTHORITY',
        actorName: 'Meera Verma (MCG Nodal Officer)',
        action: 'ISSUE_ASSIGNED',
        entityType: 'CIVIC_ISSUE',
        entityId: '1',
        detailsJson: '{"departmentId":1,"workerId":3}',
        createdAt: new Date(Date.now() - 28 * 3600_000).toISOString(),
      },
      {
        id: 2,
        actorRole: 'CITIZEN',
        actorName: 'Aarav Sharma (Demo Citizen)',
        action: 'ISSUE_REOPENED',
        entityType: 'CIVIC_ISSUE',
        entityId: '7',
        detailsJson: '{"reason":"Temporary patch washed away"}',
        createdAt: new Date(Date.now() - 14 * 3600_000).toISOString(),
      },
    ],
  };
  saveDemoStore(initial);
  return initial;
}

function saveDemoStore(store: DemoStore): void {
  try {
    localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function computeDemoPriority(
  severity: SeverityLevel,
  category: IssueCategory,
  affected: number,
  supports: number,
  lat: number,
  lng: number
) {
  const sevMap: Record<SeverityLevel, number> = { CRITICAL: 30, HIGH: 22, MEDIUM: 13, LOW: 6 };
  const riskMap: Record<IssueCategory, number> = {
    ROAD_ACCIDENT: 20,
    OPEN_MANHOLE: 20,
    POTHOLE: 18,
    WATER_LEAKAGE: 18,
    WATERLOGGING: 18,
    FALLEN_TREE: 18,
    TRAFFIC_SIGNAL_FAILURE: 18,
    DRAINAGE: 16,
    STREETLIGHT: 16,
    ROAD_DAMAGE: 16,
    TRAFFIC_PROBLEM: 15,
    ROAD_CONSTRUCTION: 15,
    GARBAGE: 10,
    OTHER: 8,
  };
  const sevScore = sevMap[severity];
  const riskScore = riskMap[category];
  const citScore = Math.min(15, Math.round((Math.log10(Math.max(1, affected)) / 3) * 150) / 10);
  const durScore = 2.0;
  const landmarks = [
    { name: 'Hazratganj Metro Station', lat: 26.8486, lng: 80.9422 },
    { name: 'Charbagh Railway & Metro Station', lat: 26.8318, lng: 80.9191 },
    { name: 'KGMU Medical Campus', lat: 26.8692, lng: 80.9162 },
    { name: 'Lohia Institute of Medical Sciences', lat: 26.8632, lng: 81.0040 },
    { name: 'Awadh Crossing Underpass', lat: 26.8034, lng: 80.8898 },
    { name: 'IFFCO Chowk Metro Station', lat: 28.4725, lng: 77.0724 },
  ];
  let nearest = landmarks[0].name;
  let minD = Number.MAX_VALUE;
  for (const lm of landmarks) {
    const d = haversineMeters(lat, lng, lm.lat, lm.lng);
    if (d < minD) {
      minD = d;
      nearest = `${lm.name} (${Math.round(d)}m)`;
    }
  }
  const proxScore = minD <= 300 ? 12 : minD <= 750 ? 8 : minD <= 1500 ? 4 : 0;
  const supScore = Math.min(8, Math.round((supports / 15) * 80) / 10);
  const totalScore = Math.min(100, Math.round((sevScore + riskScore + citScore + durScore + proxScore + supScore) * 10) / 10);
  const level: PriorityLevel =
    totalScore >= 78 ? 'CRITICAL' : totalScore >= 56 ? 'HIGH' : totalScore >= 34 ? 'MEDIUM' : 'LOW';
  return {
    totalScore,
    level,
    severityScore: sevScore,
    safetyRiskScore: riskScore,
    citizensAffectedScore: citScore,
    durationScore: durScore,
    proximityScore: proxScore,
    supportScore: supScore,
    nearestSensitiveLandmark: nearest,
  };
}

class ApiHttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'ApiHttpError';
  }
}

export class ApiClient {
  public usingDemoFallback = false;

  private getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  private getCurrentUser(): UserSummary | null {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as UserSummary;
    } catch {
      return null;
    }
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const headers = new Headers(options.headers || {});
    const token = this.getToken();
    if (token && token !== 'DEMO_TOKEN') {
      headers.set('Authorization', `Bearer ${token}`);
    }
    if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new ApiHttpError(res.status, errBody.error || errBody.message || `Request failed (${res.status})`);
    }
    this.usingDemoFallback = false;
    return res.json() as Promise<T>;
  }

  async login(email: string, password: string): Promise<{ token: string; user: UserSummary }> {
    try {
      return await this.request('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
    } catch (err) {
      const match = Object.values(DEMO_USERS).find((u) => u.email.toLowerCase() === email.toLowerCase());
      if (match && password === 'CityPulse@2026') {
        this.usingDemoFallback = true;
        return { token: 'DEMO_TOKEN', user: match };
      }
      throw err;
    }
  }

  async register(fullName: string, email: string, phoneNumber: string, password: string): Promise<{ token: string; user: UserSummary }> {
    try {
      return await this.request('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, phoneNumber, password }),
      });
    } catch {
      this.usingDemoFallback = true;
      const store = loadDemoStore();
      const newUser: UserSummary = {
        id: Date.now(),
        fullName,
        emailMasked: `${email.slice(0, 2)}***@${email.split('@')[1] || 'citypulse.demo'}`,
        role: 'CITIZEN',
        zoneId: 2,
        zoneName: 'Sector 29 & IFFCO Chowk',
        isActive: true,
      };
      store.users.push(newUser);
      saveDemoStore(store);
      return { token: 'DEMO_TOKEN', user: newUser };
    }
  }

  async listIssues(filters?: {
    category?: string;
    severity?: string;
    status?: string;
    zoneId?: string;
    search?: string;
  }): Promise<CivicIssue[]> {
    if (isSupabaseConfigured) {
      return supabaseDataService.listIssues(filters);
    }
    const params = new URLSearchParams();
    if (filters?.category) params.set('category', filters.category);
    if (filters?.severity) params.set('severity', filters.severity);
    if (filters?.status) params.set('status', filters.status);
    if (filters?.zoneId) params.set('zoneId', filters.zoneId);
    if (filters?.search) params.set('search', filters.search);
    const qs = params.toString() ? `?${params.toString()}` : '';
    try {
      return await this.request(`/api/v1/issues${qs}`);
    } catch {
      this.usingDemoFallback = true;
      const store = loadDemoStore();
      return store.issues
        .filter((i) => !filters?.category || i.category === filters.category)
        .filter((i) => !filters?.severity || i.severity === filters.severity)
        .filter((i) => !filters?.status || i.status === filters.status)
        .filter((i) => !filters?.zoneId || String(i.zoneId) === filters.zoneId)
        .filter((i) => {
          if (!filters?.search) return true;
          const q = filters.search.toLowerCase();
          return (
            i.title.toLowerCase().includes(q) ||
            i.trackingCode.toLowerCase().includes(q) ||
            (i.addressText || '').toLowerCase().includes(q)
          );
        })
        .sort((a, b) => b.priorityScore - a.priorityScore);
    }
  }

  async getIssue(id: number): Promise<CivicIssue> {
    if (isSupabaseConfigured) {
      return supabaseDataService.getIssue(id);
    }
    try {
      return await this.request(`/api/v1/issues/${id}`);
    } catch {
      this.usingDemoFallback = true;
      const found = loadDemoStore().issues.find((i) => i.id === id);
      if (!found) throw new Error('Issue not found');
      return found;
    }
  }

  async listMyReports(): Promise<CivicIssue[]> {
    if (isSupabaseConfigured) {
      return supabaseDataService.listMyReports();
    }
    try {
      return await this.request('/api/v1/issues/my');
    } catch {
      this.usingDemoFallback = true;
      const user = this.getCurrentUser();
      const all = loadDemoStore().issues;
      return all.filter((i) => !i.isDemoData || (user?.role === 'CITIZEN' && i.id <= 5));
    }
  }

  async listWorkerAssigned(): Promise<CivicIssue[]> {
    if (isSupabaseConfigured) {
      return supabaseDataService.listWorkerAssigned();
    }
    try {
      return await this.request('/api/v1/issues/worker/assigned');
    } catch {
      this.usingDemoFallback = true;
      const user = this.getCurrentUser();
      return loadDemoStore().issues.filter(
        (i) => (i.assignedWorkerId === user?.id || i.assignedWorkerId === 3) && i.status !== 'RESOLVED'
      );
    }
  }

  async scanImage(file: File, hint: string): Promise<AiScanResult> {
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('hint', hint);
      return await this.request('/api/v1/issues/ai/scan', { method: 'POST', body: fd });
    } catch {
      this.usingDemoFallback = true;
      const txt = `${file.name} ${hint}`.toLowerCase();
      let cat: IssueCategory = 'POTHOLE';
      let sev: SeverityLevel = 'HIGH';
      let desc = 'AI recommendation: Pavement cavity / pothole pattern detected. Please review and confirm.';
      if (txt.includes('garbage') || txt.includes('waste')) {
        cat = 'GARBAGE';
        sev = 'MEDIUM';
        desc = 'AI recommendation: Roadside solid waste accumulation indicated.';
      } else if (txt.includes('water') || txt.includes('leak')) {
        cat = 'WATER_LEAKAGE';
        sev = 'HIGH';
        desc = 'AI recommendation: Surface water pooling consistent with pipeline leakage.';
      } else if (txt.includes('drain') || txt.includes('flood')) {
        cat = 'DRAINAGE';
        sev = 'HIGH';
        desc = 'AI recommendation: Stormwater drain obstruction / waterlogging detected.';
      } else if (txt.includes('light') || txt.includes('dark')) {
        cat = 'STREETLIGHT';
        sev = 'MEDIUM';
        desc = 'AI recommendation: Non-functional streetlight pole indicated.';
      } else if (txt.includes('road') || txt.includes('crack')) {
        cat = 'ROAD_DAMAGE';
        sev = 'HIGH';
        desc = 'AI recommendation: Structural carriageway edge damage detected.';
      }
      return {
        model_version: 'citypulse-client-sim-v1',
        predicted_category: cat,
        predicted_severity: sev,
        confidence_score: 0.78,
        generated_description: desc,
        perceptual_hash: '8e4c2a1f9b7d3c50',
        detected_objects: [{ label: cat.toLowerCase().replace('_', ' '), confidence: 0.78, region_hint: 'center' }],
        is_verified_fact: false,
        disclaimer: 'AI prediction is an unverified recommendation. Citizen confirmation and municipal verification are required.',
      };
    }
  }

  async checkDuplicates(payload: {
    latitude: number;
    longitude: number;
    category?: IssueCategory;
    description?: string;
    perceptualHash?: string;
  }): Promise<DuplicateCandidate[]> {
    if (isSupabaseConfigured) {
      return supabaseDataService.checkDuplicates(payload);
    }
    try {
      return await this.request('/api/v1/issues/duplicates/check', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch {
      this.usingDemoFallback = true;
      const issues = loadDemoStore().issues.filter((i) => i.status !== 'RESOLVED');
      return issues
        .map((i) => {
          const d = haversineMeters(payload.latitude, payload.longitude, i.latitude, i.longitude);
          if (d > 350) return null;
          const geoScore = Math.max(0, 1 - d / 350);
          const catScore = payload.category === i.category ? 1 : 0.25;
          const sim = Math.round((0.6 * geoScore + 0.4 * catScore) * 100) / 100;
          if (sim < 0.45) return null;
          return {
            issueId: i.id,
            trackingCode: i.trackingCode,
            title: i.title,
            category: i.category,
            distanceMeters: Math.round(d),
            similarityScore: sim,
            reason: `${Math.round(d)}m away${payload.category === i.category ? ', same category' : ''}`,
            status: i.status,
            supportCount: i.supportCount,
          };
        })
        .filter((x): x is DuplicateCandidate => x !== null)
        .sort((a, b) => b.similarityScore - a.similarityScore);
    }
  }

  async createIssue(
    payload: {
      title: string;
      description: string;
      category: IssueCategory;
      aiSuggestedCategory?: IssueCategory | null;
      severity: SeverityLevel;
      latitude: number;
      longitude: number;
      addressText: string;
      citizensAffectedEstimate: number;
      aiGeneratedDescription?: string;
      aiConfidenceScore?: number;
      perceptualHash?: string;
    },
    photoPreviewDataUrl?: string,
    photoFile?: File | null
  ): Promise<CivicIssue> {
    if (isSupabaseConfigured) {
      return supabaseDataService.createIssue(payload, photoFile);
    }
    try {
      const created = await this.request<CivicIssue>('/api/v1/issues', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (photoFile) {
        const fd = new FormData();
        fd.append('stage', 'REPORT');
        fd.append('file', photoFile);
        if (payload.perceptualHash) {
          fd.append('perceptualHash', payload.perceptualHash);
        }
        await this.request(`/api/v1/issues/${created.id}/images`, { method: 'POST', body: fd });
        return await this.getIssue(created.id);
      }
      return created;
    } catch {
      this.usingDemoFallback = true;
      const store = loadDemoStore();
      const user = this.getCurrentUser();
      const nearestZone = store.zones.reduce((best, z) =>
        haversineMeters(payload.latitude, payload.longitude, z.centerLat, z.centerLng) <
        haversineMeters(payload.latitude, payload.longitude, best.centerLat, best.centerLng)
          ? z
          : best
      );
      const breakdown = computeDemoPriority(
        payload.severity,
        payload.category,
        payload.citizensAffectedEstimate,
        1,
        payload.latitude,
        payload.longitude
      );
      const nowIso = new Date().toISOString();
      const id = Math.max(0, ...store.issues.map((i) => i.id)) + 1;
      const created: CivicIssue = {
        id,
        trackingCode: `GGN-2026-${1000 + id}`,
        title: payload.title,
        description: payload.description,
        category: payload.category,
        aiSuggestedCategory: payload.aiSuggestedCategory,
        severity: payload.severity,
        priorityLevel: breakdown.level,
        priorityScore: breakdown.totalScore,
        priorityBreakdown: breakdown,
        status: payload.aiSuggestedCategory ? 'AI_ANALYZED' : 'REPORTED',
        latitude: payload.latitude,
        longitude: payload.longitude,
        addressText: payload.addressText,
        zoneId: nearestZone.id,
        zoneName: nearestZone.name,
        citizensAffectedEstimate: payload.citizensAffectedEstimate,
        supportCount: 1,
        reopenCount: 0,
        isDemoData: true,
        reporterDisplayLabel: `Citizen Sensor #${user?.id || 1}`,
        images: photoPreviewDataUrl
          ? [{ id: Date.now(), stage: 'REPORT', url: photoPreviewDataUrl, createdAt: nowIso }]
          : [],
        history: [
          {
            id: Date.now(),
            toStatus: payload.aiSuggestedCategory ? 'AI_ANALYZED' : 'REPORTED',
            changedByRole: 'CITIZEN',
            remarks: 'Submitted via CityPulse report form.',
            createdAt: nowIso,
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      store.issues.unshift(created);
      store.notifications.unshift({
        id: Date.now(),
        issueId: created.id,
        type: 'REPORT_SUBMITTED',
        title: `Report Logged: ${created.trackingCode}`,
        message: `Your issue "${created.title}" is scored ${created.priorityScore} (${created.priorityLevel}).`,
        isRead: false,
        createdAt: nowIso,
      });
      saveDemoStore(store);
      return created;
    }
  }

  async updateIssue(
    issueId: number,
    payload: {
      title: string;
      description: string;
      category: IssueCategory;
      severity: SeverityLevel;
      addressText: string;
      citizensAffectedEstimate: number;
    }
  ): Promise<CivicIssue> {
    if (isSupabaseConfigured) {
      return supabaseDataService.updateIssue(issueId, payload);
    }
    try {
      return await this.request(`/api/v1/issues/${issueId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      this.usingDemoFallback = true;
      const store = loadDemoStore();
      const issue = store.issues.find((i) => i.id === issueId);
      if (!issue) throw new Error('Issue not found');
      issue.title = payload.title;
      issue.description = payload.description;
      issue.category = payload.category;
      issue.severity = payload.severity;
      issue.addressText = payload.addressText;
      issue.citizensAffectedEstimate = payload.citizensAffectedEstimate;
      issue.priorityBreakdown = computeDemoPriority(
        issue.severity,
        issue.category,
        issue.citizensAffectedEstimate,
        issue.supportCount,
        issue.latitude,
        issue.longitude
      );
      issue.priorityScore = issue.priorityBreakdown.totalScore;
      issue.priorityLevel = issue.priorityBreakdown.level;
      issue.updatedAt = new Date().toISOString();
      issue.history.push({
        id: Date.now(),
        fromStatus: issue.status,
        toStatus: issue.status,
        changedByRole: this.getCurrentUser()?.role || 'CITIZEN',
        remarks: 'Issue report details updated.',
        createdAt: issue.updatedAt,
      });
      saveDemoStore(store);
      return issue;
    }
  }

  async deleteIssue(issueId: number): Promise<void> {
    if (isSupabaseConfigured) {
      return supabaseDataService.deleteIssue(issueId);
    }
    try {
      await this.request(`/api/v1/issues/${issueId}`, { method: 'DELETE' });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      this.usingDemoFallback = true;
      const store = loadDemoStore();
      store.issues = store.issues.filter((i) => i.id !== issueId);
      store.notifications = store.notifications.filter((n) => n.issueId !== issueId);
      saveDemoStore(store);
    }
  }

  async supportIssue(issueId: number, comment?: string): Promise<CivicIssue> {
    if (isSupabaseConfigured) {
      return supabaseDataService.supportIssue(issueId, comment);
    }
    try {
      return await this.request(`/api/v1/issues/${issueId}/support`, {
        method: 'POST',
        body: JSON.stringify({ comment }),
      });
    } catch {
      this.usingDemoFallback = true;
      const store = loadDemoStore();
      const issue = store.issues.find((i) => i.id === issueId);
      if (!issue) throw new Error('Issue not found');
      issue.supportCount += 1;
      issue.priorityBreakdown = computeDemoPriority(
        issue.severity,
        issue.category,
        issue.citizensAffectedEstimate,
        issue.supportCount,
        issue.latitude,
        issue.longitude
      );
      issue.priorityScore = issue.priorityBreakdown.totalScore;
      issue.priorityLevel = issue.priorityBreakdown.level;
      saveDemoStore(store);
      return issue;
    }
  }

  async assignIssue(
    issueId: number,
    departmentId: number,
    fieldWorkerId?: string | number,
    notes?: string
  ): Promise<CivicIssue> {
    if (isSupabaseConfigured) {
      return supabaseDataService.assignIssue(issueId, departmentId, fieldWorkerId, notes);
    }
    try {
      return await this.request(`/api/v1/issues/${issueId}/assign`, {
        method: 'POST',
        body: JSON.stringify({ departmentId, fieldWorkerId: fieldWorkerId || null, notes }),
      });
    } catch {
      this.usingDemoFallback = true;
      const store = loadDemoStore();
      const issue = store.issues.find((i) => i.id === issueId);
      const dept = store.departments.find((d) => d.id === departmentId);
      const worker = DEMO_WORKERS.find((w) => w.id === fieldWorkerId);
      if (!issue || !dept) throw new Error('Issue or Department not found');
      const prev = issue.status;
      issue.departmentId = dept.id;
      issue.departmentName = dept.name;
      issue.assignedWorkerId = worker?.id || null;
      issue.assignedWorkerName = worker?.fullName || null;
      issue.status = 'ASSIGNED';
      issue.updatedAt = new Date().toISOString();
      issue.history.push({
        id: Date.now(),
        fromStatus: prev,
        toStatus: 'ASSIGNED',
        changedByRole: 'MUNICIPAL_AUTHORITY',
        remarks: `Assigned to ${dept.name}${worker ? ` (${worker.fullName})` : ''}`,
        createdAt: issue.updatedAt,
      });
      saveDemoStore(store);
      return issue;
    }
  }

  async updateStatus(issueId: number, status: IssueStatus, remarks: string): Promise<CivicIssue> {
    if (isSupabaseConfigured) {
      return supabaseDataService.updateStatus(issueId, status, remarks);
    }
    try {
      return await this.request(`/api/v1/issues/${issueId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, remarks }),
      });
    } catch {
      this.usingDemoFallback = true;
      const store = loadDemoStore();
      const issue = store.issues.find((i) => i.id === issueId);
      if (!issue) throw new Error('Issue not found');
      const prev = issue.status;
      const finalStatus = status === 'RESOLUTION_SUBMITTED' ? 'CITIZEN_VERIFICATION' : status;
      issue.status = finalStatus;
      issue.updatedAt = new Date().toISOString();
      if (finalStatus === 'RESOLVED') issue.resolvedAt = issue.updatedAt;
      issue.history.push({
        id: Date.now(),
        fromStatus: prev,
        toStatus: finalStatus,
        changedByRole: this.getCurrentUser()?.role || 'FIELD_WORKER',
        remarks,
        createdAt: issue.updatedAt,
      });
      saveDemoStore(store);
      return issue;
    }
  }

  async uploadEvidenceImage(
    issueId: number,
    stage: 'BEFORE' | 'AFTER' | 'VERIFICATION',
    file: File,
    previewUrl: string
  ): Promise<void> {
    if (isSupabaseConfigured) {
      return supabaseDataService.uploadEvidenceImage(issueId, stage, file);
    }
    try {
      const fd = new FormData();
      fd.append('stage', stage);
      fd.append('file', file);
      await this.request(`/api/v1/issues/${issueId}/images`, { method: 'POST', body: fd });
    } catch {
      this.usingDemoFallback = true;
      const store = loadDemoStore();
      const issue = store.issues.find((i) => i.id === issueId);
      if (issue) {
        issue.images.push({ id: Date.now(), stage, url: previewUrl, createdAt: new Date().toISOString() });
        saveDemoStore(store);
      }
    }
  }

  async verifyResolution(issueId: number, confirmedResolved: boolean, feedback: string): Promise<CivicIssue> {
    if (isSupabaseConfigured) {
      return supabaseDataService.verifyResolution(issueId, confirmedResolved, feedback);
    }
    try {
      return await this.request(`/api/v1/issues/${issueId}/verify`, {
        method: 'POST',
        body: JSON.stringify({ confirmedResolved, feedback }),
      });
    } catch {
      this.usingDemoFallback = true;
      const store = loadDemoStore();
      const issue = store.issues.find((i) => i.id === issueId);
      if (!issue) throw new Error('Issue not found');
      const prev = issue.status;
      issue.status = confirmedResolved ? 'RESOLVED' : 'REOPENED';
      if (confirmedResolved) {
        issue.resolvedAt = new Date().toISOString();
      } else {
        issue.reopenCount += 1;
        issue.resolvedAt = null;
      }
      issue.updatedAt = new Date().toISOString();
      issue.history.push({
        id: Date.now(),
        fromStatus: prev,
        toStatus: issue.status,
        changedByRole: 'CITIZEN',
        remarks: feedback || (confirmedResolved ? 'Confirmed resolved by citizen' : 'Disputed and reopened by citizen'),
        createdAt: issue.updatedAt,
      });
      saveDemoStore(store);
      return issue;
    }
  }

  async correctClassification(
    issueId: number,
    correctedCategory: IssueCategory,
    correctedSeverity?: SeverityLevel,
    remarks?: string
  ): Promise<CivicIssue> {
    if (isSupabaseConfigured) {
      return supabaseDataService.correctClassification(issueId, correctedCategory, correctedSeverity, remarks);
    }
    try {
      return await this.request(`/api/v1/issues/${issueId}/classification`, {
        method: 'PATCH',
        body: JSON.stringify({ correctedCategory, correctedSeverity, remarks }),
      });
    } catch {
      this.usingDemoFallback = true;
      const store = loadDemoStore();
      const issue = store.issues.find((i) => i.id === issueId);
      if (!issue) throw new Error('Issue not found');
      issue.category = correctedCategory;
      if (correctedSeverity) issue.severity = correctedSeverity;
      issue.priorityBreakdown = computeDemoPriority(
        issue.severity,
        issue.category,
        issue.citizensAffectedEstimate,
        issue.supportCount,
        issue.latitude,
        issue.longitude
      );
      issue.priorityScore = issue.priorityBreakdown.totalScore;
      issue.priorityLevel = issue.priorityBreakdown.level;
      issue.history.push({
        id: Date.now(),
        fromStatus: issue.status,
        toStatus: issue.status,
        changedByRole: 'MUNICIPAL_AUTHORITY',
        remarks: `Classification corrected to ${correctedCategory}. ${remarks || ''}`.trim(),
        createdAt: new Date().toISOString(),
      });
      saveDemoStore(store);
      return issue;
    }
  }

  async getAnalytics(): Promise<AnalyticsSummary> {
    if (isSupabaseConfigured) {
      return supabaseDataService.getAnalytics();
    }
    try {
      return await this.request('/api/v1/analytics/summary');
    } catch {
      this.usingDemoFallback = true;
      const store = loadDemoStore();
      const all = store.issues;
      const resolved = all.filter((i) => i.status === 'RESOLVED').length;
      const total = all.length;
      const rate = total > 0 ? Math.round((resolved / total) * 1000) / 10 : 0;
      const zoneStats = store.zones.map((z) => {
        const zi = all.filter((i) => i.zoneId === z.id);
        const zr = zi.filter((i) => i.status === 'RESOLVED').length;
        return {
          zoneId: z.id,
          zoneCode: z.zoneCode,
          zoneName: z.name,
          openCount: zi.length - zr,
          resolvedCount: zr,
          avgResolutionHours: zr > 0 ? 22.0 : 0,
        };
      });
      const departmentPerformance = store.departments.map((d) => {
        const di = all.filter((i) => i.departmentId === d.id);
        const dr = di.filter((i) => i.status === 'RESOLVED').length;
        return {
          departmentId: d.id,
          code: d.code,
          name: d.name,
          slaHours: d.slaHours,
          assignedCount: di.length,
          resolvedCount: dr,
          avgResolutionHours: dr > 0 ? 22.0 : 0,
          resolutionRatePercent: di.length > 0 ? Math.round((dr / di.length) * 1000) / 10 : 0,
        };
      });
      const categories = ([
        'POTHOLE',
        'ROAD_DAMAGE',
        'WATERLOGGING',
        'STREETLIGHT',
        'ROAD_ACCIDENT',
        'TRAFFIC_PROBLEM',
        'ROAD_CONSTRUCTION',
        'DRAINAGE',
        'WATER_LEAKAGE',
        'GARBAGE',
        'OTHER',
      ] as IssueCategory[])
        .map((c) => ({ category: c, count: all.filter((i) => i.category === c).length }))
        .filter((x) => x.count > 0);
      const topZone = [...zoneStats].sort((a, b) => b.openCount - a.openCount)[0];
      const reportedAccidents = all.filter((i) => i.category === 'ROAD_ACCIDENT').length;
      const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' });
      const monthMap = new Map<string, { reported: number; resolved: number; accidents: number }>();
      all.forEach((i) => {
        const label = monthFmt.format(new Date(i.createdAt));
        const cur = monthMap.get(label) || { reported: 0, resolved: 0, accidents: 0 };
        cur.reported += 1;
        if (i.status === 'RESOLVED') cur.resolved += 1;
        if (i.category === 'ROAD_ACCIDENT') cur.accidents += 1;
        monthMap.set(label, cur);
      });
      const monthlyTrend = Array.from(monthMap.entries()).map(([month, counts]) => ({ month, ...counts }));
      const accidentsByLocality = store.zones
        .map((z) => {
          const zi = all.filter((i) => i.zoneId === z.id);
          return {
            locality: z.name,
            accidentCount: zi.filter((i) => i.category === 'ROAD_ACCIDENT').length,
            totalIssues: zi.length,
          };
        })
        .filter((x) => x.totalIssues > 0);
      return {
        totalIssues: total,
        openIssues: total - resolved,
        resolvedIssues: resolved,
        reportedAccidents,
        resolutionRatePercent: rate,
        avgResolutionHours: 22.0,
        includesDemoData: true,
        zoneStats,
        departmentPerformance,
        categoryBreakdown: categories,
        monthlyTrend,
        accidentsByLocality,
        aiWeeklyReport: {
          city: 'Lucknow',
          periodLabel: 'Pilot Demonstration Window (Last 7 Days)',
          executiveSummary: `CityPulse Road Intelligence logged ${total} reports across Lucknow (${resolved} verified closures, ${rate}% resolution rate, 22.0h average turnaround).`,
          hotspotHighlights: [
            topZone ? `${topZone.zoneName} currently has the highest open queue (${topZone.openCount} active issues).` : 'All zones balanced.',
            'High-priority safety work flagged on Shaheed Path & Polytechnic Chauraha.',
          ],
          recommendedActions: [
            `Deploy LMC Road Engineering team to ${topZone?.zoneName || 'priority corridors'}.`,
            'Follow up on Vidhan Sabha Marg ticket awaiting citizen verification.',
            'Inspect Awadh Crossing underpass barrier markings.',
          ],
          isVerifiedFact: false,
          isDemoData: true,
        },
      };
    }
  }

  async getNews(params?: {
    category?: NewsCategory;
    city?: string;
    q?: string;
    max?: number;
  }): Promise<NewsFeedResponse> {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.city) qs.set('city', params.city);
    if (params?.q) qs.set('q', params.q);
    if (params?.max) qs.set('max', String(params.max));
    const queryStr = qs.toString() ? `?${qs.toString()}` : '';
    try {
      return await this.request<NewsFeedResponse>(`/api/v1/news${queryStr}`);
    } catch (err) {
      return {
        configured: false,
        liveSource: true,
        category: params?.category || 'ALL',
        city: params?.city || 'Lucknow',
        totalArticles: 0,
        articles: [],
        fetchedAt: new Date().toISOString(),
        errorMessage: err instanceof Error ? err.message : 'Unable to reach live GNews feed.',
      };
    }
  }

  async getHospitals(lat = 26.8467, lng = 80.9462): Promise<{ city: string; hospitals: HospitalItem[] }> {
    if (isSupabaseConfigured) {
      return supabaseDataService.getHospitals(lat, lng);
    }
    try {
      return await this.request(`/api/v1/safety/hospitals?lat=${lat}&lng=${lng}`);
    } catch {
      this.usingDemoFallback = true;
      const hospitals: HospitalItem[] = DEMO_HOSPITALS.map((h) => ({
        ...h,
        distanceKm: Math.round((haversineMeters(lat, lng, h.latitude, h.longitude) / 1000) * 100) / 100,
      })).sort((a, b) => a.distanceKm - b.distanceKm);
      return { city: 'Lucknow', hospitals };
    }
  }

  async getBlackspots(filters?: {
    locality?: string;
    days?: number;
    riskLevel?: string;
  }): Promise<BlackspotResponse> {
    if (isSupabaseConfigured) {
      return supabaseDataService.getBlackspots(filters);
    }
    const qs = new URLSearchParams();
    if (filters?.locality) qs.set('locality', filters.locality);
    if (filters?.days) qs.set('days', String(filters.days));
    if (filters?.riskLevel) qs.set('riskLevel', filters.riskLevel);
    const q = qs.toString() ? `?${qs.toString()}` : '';
    try {
      return await this.request<BlackspotResponse>(`/api/v1/safety/blackspots${q}`);
    } catch {
      this.usingDemoFallback = true;
      const store = loadDemoStore();
      const cutoff = filters?.days ? Date.now() - filters.days * 86_400_000 : null;
      const relevant = store.issues.filter((i) => {
        if (cutoff && new Date(i.createdAt).getTime() < cutoff) return false;
        if (filters?.locality) {
          const lq = filters.locality.toLowerCase();
          if (!(i.zoneName || '').toLowerCase().includes(lq) && !(i.addressText || '').toLowerCase().includes(lq)) {
            return false;
          }
        }
        return i.category === 'ROAD_ACCIDENT' || i.severity === 'CRITICAL' || i.severity === 'HIGH';
      });

      const clusters: CivicIssue[][] = [];
      for (const item of relevant) {
        const match = clusters.find((c) => haversineMeters(c[0].latitude, c[0].longitude, item.latitude, item.longitude) <= 450);
        if (match) match.push(item);
        else clusters.push([item]);
      }

      const blackspots = clusters
        .map((c) => {
          const lead = c[0];
          const acc = c.filter((i) => i.category === 'ROAD_ACCIDENT').length;
          const haz = c.length - acc;
          const crit = c.filter((i) => i.severity === 'CRITICAL').length;
          const high = c.filter((i) => i.severity === 'HIGH').length;
          const ver = c.filter((i) => !i.isDemoData && ['VERIFIED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED'].includes(i.status)).length;
          const riskScore = Math.min(100, Math.round((acc * 24 + haz * 10 + crit * 14 + high * 7 + ver * 5) * 10) / 10);
          const riskLevel: PriorityLevel = riskScore >= 78 ? 'CRITICAL' : riskScore >= 56 ? 'HIGH' : riskScore >= 34 ? 'MEDIUM' : 'LOW';
          return {
            clusterId: `BLK-LKO-${lead.id}`,
            stretchName: lead.addressText || lead.zoneName || 'Lucknow Corridor',
            locality: lead.zoneName || 'Lucknow',
            latitude: lead.latitude,
            longitude: lead.longitude,
            accidentFrequency: acc,
            verifiedHazardCount: haz,
            totalIncidents: c.length,
            criticalCount: crit,
            highCount: high,
            riskScore,
            riskLevel,
            adminVerifiedCount: ver,
            citizenReportedCount: c.filter((i) => !i.isDemoData).length,
            pilotSampleCount: c.filter((i) => i.isDemoData).length,
            isOfficialCertification: false,
            latestIncidentAt: lead.createdAt,
            issueIds: c.map((i) => i.id),
          };
        })
        .filter((b) => !filters?.riskLevel || b.riskLevel === filters.riskLevel)
        .sort((a, b) => b.riskScore - a.riskScore);

      return {
        city: 'Lucknow',
        totalBlackspots: blackspots.length,
        blackspots,
        localityStats: store.zones.map((z) => {
          const zi = store.issues.filter((i) => i.zoneId === z.id);
          return {
            zoneId: z.id,
            zoneCode: z.zoneCode,
            locality: z.name,
            accidentCount: zi.filter((i) => i.category === 'ROAD_ACCIDENT').length,
            hazardCount: zi.filter((i) => i.category !== 'ROAD_ACCIDENT').length,
            criticalCount: zi.filter((i) => i.severity === 'CRITICAL').length,
            totalReports: zi.length,
          };
        }),
        accidentHistory: store.issues
          .filter((i) => i.category === 'ROAD_ACCIDENT')
          .map((i) => ({
            id: i.id,
            trackingCode: i.trackingCode,
            title: i.title,
            locality: i.zoneName || 'Lucknow',
            addressText: i.addressText || 'Lucknow',
            severity: i.severity,
            status: i.status,
            latitude: i.latitude,
            longitude: i.longitude,
            isDemoData: i.isDemoData,
            dataProvenance: i.isDemoData ? 'PILOT_SAMPLE' : 'CITIZEN_REPORTED',
            createdAt: i.createdAt,
          })),
        isOfficialCertification: false,
        disclaimer:
          'Black spot risk scores are calculated from CityPulse citizen-reported, admin-verified, and labeled pilot records. They are advisory indicators and not official MoRTH / UP Police certifications.',
      };
    }
  }

  async listZones(): Promise<CityZone[]> {
    if (isSupabaseConfigured) return supabaseDataService.listZones();
    try {
      return await this.request('/api/v1/zones');
    } catch {
      this.usingDemoFallback = true;
      return loadDemoStore().zones;
    }
  }

  async listDepartments(): Promise<Department[]> {
    if (isSupabaseConfigured) return supabaseDataService.listDepartments();
    try {
      return await this.request('/api/v1/departments');
    } catch {
      this.usingDemoFallback = true;
      return loadDemoStore().departments;
    }
  }

  async listWorkers(): Promise<UserSummary[]> {
    if (isSupabaseConfigured) return supabaseDataService.listWorkers();
    try {
      return await this.request('/api/v1/admin/workers');
    } catch {
      this.usingDemoFallback = true;
      return DEMO_WORKERS;
    }
  }

  async listNotifications(): Promise<NotificationItem[]> {
    if (isSupabaseConfigured) return supabaseDataService.listNotifications();
    try {
      return await this.request('/api/v1/notifications');
    } catch {
      this.usingDemoFallback = true;
      return loadDemoStore().notifications;
    }
  }

  async markNotificationRead(id: number): Promise<void> {
    if (isSupabaseConfigured) return supabaseDataService.markNotificationRead(id);
    try {
      await this.request(`/api/v1/notifications/${id}/read`, { method: 'PATCH' });
    } catch {
      const store = loadDemoStore();
      const item = store.notifications.find((n) => n.id === id);
      if (item) {
        item.isRead = true;
        saveDemoStore(store);
      }
    }
  }

  async markAllNotificationsRead(): Promise<void> {
    if (isSupabaseConfigured) return supabaseDataService.markAllNotificationsRead();
    try {
      await this.request('/api/v1/notifications/read-all', { method: 'POST' });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      const store = loadDemoStore();
      store.notifications.forEach((n) => {
        n.isRead = true;
      });
      saveDemoStore(store);
    }
  }

  async deleteNotification(id: number): Promise<void> {
    if (isSupabaseConfigured) return supabaseDataService.deleteNotification(id);
    try {
      await this.request(`/api/v1/notifications/${id}`, { method: 'DELETE' });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      const store = loadDemoStore();
      store.notifications = store.notifications.filter((n) => n.id !== id);
      saveDemoStore(store);
    }
  }

  async listAdminUsers(): Promise<UserSummary[]> {
    if (isSupabaseConfigured) return supabaseDataService.listAdminUsers();
    try {
      return await this.request('/api/v1/admin/users');
    } catch {
      return loadDemoStore().users;
    }
  }

  async updateAdminUserRole(id: string | number, role: RoleName, isActive: boolean): Promise<UserSummary> {
    if (isSupabaseConfigured) return supabaseDataService.updateAdminUserRole(id, role, isActive);
    try {
      return await this.request(`/api/v1/admin/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ role, isActive }),
      });
    } catch {
      const store = loadDemoStore();
      const u = store.users.find((x) => x.id === id);
      if (!u) throw new Error('User not found');
      u.role = role;
      u.isActive = isActive;
      saveDemoStore(store);
      return u;
    }
  }

  async createDepartment(payload: { code: string; name: string; contactEmail: string; slaHours: number }): Promise<Department> {
    if (isSupabaseConfigured) return supabaseDataService.createDepartment(payload);
    try {
      return await this.request('/api/v1/admin/departments', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      const store = loadDemoStore();
      const dept: Department = {
        id: Date.now(),
        code: payload.code.toUpperCase(),
        name: payload.name,
        cityCode: 'GGN',
        contactEmail: payload.contactEmail,
        slaHours: payload.slaHours,
        isActive: true,
      };
      store.departments.push(dept);
      saveDemoStore(store);
      return dept;
    }
  }

  async updateDepartment(
    id: number,
    payload: { name: string; contactEmail: string; slaHours: number; isActive?: boolean }
  ): Promise<Department> {
    if (isSupabaseConfigured) return supabaseDataService.updateDepartment(id, payload);
    try {
      return await this.request(`/api/v1/admin/departments/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      const store = loadDemoStore();
      const dept = store.departments.find((d) => d.id === id);
      if (!dept) throw new Error('Department not found');
      dept.name = payload.name;
      dept.contactEmail = payload.contactEmail;
      dept.slaHours = payload.slaHours;
      if (payload.isActive !== undefined) dept.isActive = payload.isActive;
      saveDemoStore(store);
      return dept;
    }
  }

  async deleteDepartment(id: number): Promise<void> {
    if (isSupabaseConfigured) return supabaseDataService.deleteDepartment(id);
    try {
      await this.request(`/api/v1/admin/departments/${id}`, { method: 'DELETE' });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      const store = loadDemoStore();
      store.departments = store.departments.filter((d) => d.id !== id);
      saveDemoStore(store);
    }
  }

  async createZone(payload: {
    cityName: string;
    stateName: string;
    zoneCode: string;
    name: string;
    centerLat: number;
    centerLng: number;
    populationEstimate?: number;
  }): Promise<CityZone> {
    if (isSupabaseConfigured) return supabaseDataService.createZone(payload);
    try {
      return await this.request('/api/v1/admin/zones', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      const store = loadDemoStore();
      const z: CityZone = { id: Date.now(), ...payload };
      store.zones.push(z);
      saveDemoStore(store);
      return z;
    }
  }

  async updateZone(
    id: number,
    payload: {
      cityName: string;
      stateName: string;
      name: string;
      centerLat: number;
      centerLng: number;
      populationEstimate?: number;
    }
  ): Promise<CityZone> {
    if (isSupabaseConfigured) return supabaseDataService.updateZone(id, payload);
    try {
      return await this.request(`/api/v1/admin/zones/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      const store = loadDemoStore();
      const z = store.zones.find((item) => item.id === id);
      if (!z) throw new Error('Zone not found');
      Object.assign(z, payload);
      saveDemoStore(store);
      return z;
    }
  }

  async deleteZone(id: number): Promise<void> {
    if (isSupabaseConfigured) return supabaseDataService.deleteZone(id);
    try {
      await this.request(`/api/v1/admin/zones/${id}`, { method: 'DELETE' });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      const store = loadDemoStore();
      store.zones = store.zones.filter((z) => z.id !== id);
      saveDemoStore(store);
    }
  }

  async listAuditLogs(): Promise<AuditLogItem[]> {
    if (isSupabaseConfigured) return supabaseDataService.listAuditLogs();
    try {
      return await this.request('/api/v1/admin/audit-logs');
    } catch {
      return loadDemoStore().auditLogs;
    }
  }

  async listPotholes(filters?: {
    locality?: string;
    severity?: string;
    status?: string;
    search?: string;
  }): Promise<PotholeRecord[]> {
    if (isSupabaseConfigured) return supabaseDataService.listPotholes(filters);
    const params = new URLSearchParams();
    if (filters?.locality) params.set('locality', filters.locality);
    if (filters?.severity) params.set('severity', filters.severity);
    if (filters?.status) params.set('status', filters.status);
    if (filters?.search) params.set('search', filters.search);
    const qs = params.toString() ? `?${params.toString()}` : '';
    try {
      return await this.request<PotholeRecord[]>(`/api/v1/potholes${qs}`);
    } catch {
      this.usingDemoFallback = true;
      const store = loadDemoStore();
      const list = store.potholes || DEMO_POTHOLES;
      return list
        .filter((p) => !filters?.locality || p.locality.toLowerCase() === filters.locality.toLowerCase())
        .filter((p) => !filters?.severity || p.severity === filters.severity)
        .filter((p) => !filters?.status || p.status.toLowerCase() === filters.status.toLowerCase())
        .filter((p) => {
          if (!filters?.search) return true;
          const q = filters.search.toLowerCase();
          return (
            p.roadName.toLowerCase().includes(q) ||
            p.locality.toLowerCase().includes(q) ||
            p.title.toLowerCase().includes(q)
          );
        });
    }
  }

  async listMyPotholes(): Promise<PotholeRecord[]> {
    if (isSupabaseConfigured) return supabaseDataService.listMyPotholes();
    const user = this.getCurrentUser();
    const list = loadDemoStore().potholes || DEMO_POTHOLES;
    return list.filter((p) => !p.isDemo && (!user || p.userId === String(user.id)));
  }

  async createPothole(
    payload: {
      title: string;
      roadName: string;
      locality: string;
      latitude: number;
      longitude: number;
      severity: PotholeSeverity;
      description?: string;
      imageUrl?: string | null;
    },
    photoFile?: File | null
  ): Promise<PotholeRecord> {
    if (isSupabaseConfigured) {
      return supabaseDataService.createPothole(
        { ...payload, description: payload.description || '' },
        photoFile
      );
    }
    try {
      return await this.request<PotholeRecord>('/api/v1/potholes', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      this.usingDemoFallback = true;
      const store = loadDemoStore();
      const created: PotholeRecord = {
        id: Date.now(),
        title: payload.title,
        roadName: payload.roadName,
        locality: payload.locality,
        district: 'Lucknow',
        latitude: payload.latitude,
        longitude: payload.longitude,
        severity: payload.severity,
        status: 'Pending',
        description: payload.description || '',
        imageUrl: payload.imageUrl || null,
        reportedAt: new Date().toISOString(),
        isDemo: false,
      };
      store.potholes = [created, ...(store.potholes || DEMO_POTHOLES)];
      saveDemoStore(store);
      return created;
    }
  }

  async updatePotholeDetails(
    id: number,
    payload: {
      title: string;
      roadName: string;
      locality: string;
      latitude: number;
      longitude: number;
      severity: PotholeSeverity;
      description: string;
    }
  ): Promise<PotholeRecord> {
    if (isSupabaseConfigured) return supabaseDataService.updatePotholeDetails(id, payload);
    const store = loadDemoStore();
    const list = store.potholes || DEMO_POTHOLES;
    const target = list.find((p) => p.id === id);
    if (!target) throw new Error('Pothole record not found');
    Object.assign(target, payload);
    store.potholes = list;
    saveDemoStore(store);
    return target;
  }

  async updatePotholeStatus(id: number, status: PotholeStatus, adminRemarks?: string): Promise<PotholeRecord> {
    if (isSupabaseConfigured) return supabaseDataService.updatePotholeStatus(id, status, adminRemarks);
    try {
      return await this.request<PotholeRecord>(`/api/v1/potholes/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, adminRemarks }),
      });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      const store = loadDemoStore();
      const list = store.potholes || DEMO_POTHOLES;
      const target = list.find((p) => p.id === id);
      if (!target) throw new Error('Pothole record not found');
      target.status = status;
      store.potholes = list;
      saveDemoStore(store);
      return target;
    }
  }

  async deletePothole(id: number): Promise<void> {
    if (isSupabaseConfigured) return supabaseDataService.deletePothole(id);
    try {
      await this.request(`/api/v1/potholes/${id}`, { method: 'DELETE' });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      const store = loadDemoStore();
      store.potholes = (store.potholes || DEMO_POTHOLES).filter((p) => p.id !== id);
      saveDemoStore(store);
    }
  }
}

export const apiClient = new ApiClient();
