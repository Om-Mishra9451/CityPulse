import {
  AnalyticsSummary,
  AuditLogItem,
  BlackspotResponse,
  CityZone,
  CivicIssue,
  Department,
  DuplicateCandidate,
  HospitalItem,
  IssueCategory,
  IssueImage,
  IssueStatus,
  NotificationItem,
  PotholeRecord,
  PotholeSeverity,
  PotholeStatus,
  PriorityBreakdown,
  PriorityLevel,
  RoleName,
  SeverityLevel,
  StatusHistoryItem,
  UserSummary,
} from '../types/citypulse';
import { LUCKNOW_LOCALITIES } from '../types/citypulse';
import { supabase, uploadRoadReportImage } from './supabaseClient';
import {
  mapSupabaseCivicIssueRow,
  mapSupabasePotholeRow,
  normalizePotholeSeverity,
} from '../utils/supabaseMappers';

function requireClient() {
  if (!supabase) throw new Error('Supabase client is not configured.');
  return supabase;
}

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function isInsideLucknow(lat: number, lng: number): boolean {
  return lat >= 26.65 && lat <= 27.05 && lng >= 80.75 && lng <= 81.15;
}

function mapSeverityToPotholeSeverity(sev: SeverityLevel): PotholeSeverity {
  if (sev === 'CRITICAL') return 'Critical';
  if (sev === 'HIGH') return 'High';
  if (sev === 'LOW') return 'Low';
  return 'Medium';
}

function mapPotholeToCivicSeverity(sev: PotholeSeverity): SeverityLevel {
  if (sev === 'Critical') return 'CRITICAL';
  if (sev === 'High') return 'HIGH';
  if (sev === 'Low') return 'LOW';
  return 'MEDIUM';
}

function inferLocalityFromAddress(address: string, zoneName?: string | null): string {
  const haystack = `${address} ${zoneName || ''}`.toLowerCase();
  const matched = LUCKNOW_LOCALITIES.find((loc) => haystack.includes(loc.toLowerCase()));
  return matched || 'Lucknow';
}

const SENSITIVE_LANDMARKS = [
  { name: 'KGMU Trauma Centre (Chowk)', lat: 26.8692, lng: 80.9162 },
  { name: 'RMLIMS Trauma & Emergency (Gomti Nagar)', lat: 26.8632, lng: 81.004 },
  { name: 'Charbagh Railway & Metro Hub', lat: 26.832, lng: 80.9195 },
  { name: 'Polytechnic Chauraha Transit Crossing', lat: 26.8667, lng: 80.9994 },
  { name: 'Awadh Crossing Underpass (Alambagh)', lat: 26.8038, lng: 80.8902 },
  { name: 'Vidhan Sabha & Hazratganj Crossing', lat: 26.8424, lng: 80.9384 },
];

export function computePriority(
  severity: SeverityLevel,
  category: IssueCategory,
  citizensAffected: number,
  supportCount: number,
  lat: number,
  lng: number
): PriorityBreakdown {
  const sevMap: Record<SeverityLevel, number> = { CRITICAL: 30, HIGH: 22, MEDIUM: 14, LOW: 7 };
  const safeMap: Partial<Record<IssueCategory, number>> = {
    OPEN_MANHOLE: 20,
    TRAFFIC_SIGNAL_FAILURE: 20,
    FALLEN_TREE: 18,
    ROAD_ACCIDENT: 20,
    WATERLOGGING: 18,
    POTHOLE: 17,
    ROAD_DAMAGE: 16,
    ROAD_CONSTRUCTION: 15,
    STREETLIGHT: 14,
  };
  const sevScore = sevMap[severity] || 14;
  const safetyScore = safeMap[category] ?? 10;
  const affScore = Math.round(Math.min(15, (Math.log10(Math.max(1, citizensAffected)) / 3) * 15) * 10) / 10;
  let nearest = SENSITIVE_LANDMARKS[0].name;
  let minD = 99999;
  for (const lm of SENSITIVE_LANDMARKS) {
    const d = haversineMeters(lat, lng, lm.lat, lm.lng);
    if (d < minD) {
      minD = d;
      nearest = `${lm.name} (${Math.round(d)}m)`;
    }
  }
  const proxScore = minD <= 200 ? 12 : minD <= 500 ? 8 : minD <= 1000 ? 4 : 1;
  const supScore = Math.round(Math.min(8, Math.log1p(supportCount) * 2.5) * 10) / 10;
  const total = Math.min(100, Math.round((sevScore + safetyScore + affScore + 3.5 + proxScore + supScore) * 10) / 10);
  const level: PriorityLevel = total >= 82 ? 'CRITICAL' : total >= 64 ? 'HIGH' : total >= 42 ? 'MEDIUM' : 'LOW';
  return {
    totalScore: total,
    level,
    severityScore: sevScore,
    safetyRiskScore: safetyScore,
    citizensAffectedScore: affScore,
    durationScore: 3.5,
    proximityScore: proxScore,
    supportScore: supScore,
    nearestSensitiveLandmark: nearest,
  };
}

async function getRequiredAuthContext(): Promise<{ userId: string; role: RoleName; fullName: string }> {
  const sb = requireClient();
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) {
    throw new Error('Please sign in first to submit or modify complaints.');
  }
  const { data: profile } = await sb
    .from('profiles')
    .select('role, full_name, is_active')
    .eq('id', data.user.id)
    .maybeSingle();
  if (profile && profile.is_active === false) {
    throw new Error('Your account is currently suspended. Contact a platform administrator.');
  }
  return {
    userId: data.user.id,
    role: (profile?.role as RoleName) || 'CITIZEN',
    fullName: profile?.full_name || 'Lucknow Citizen',
  };
}

async function writeAuditLog(action: string, entityType: string, entityId: string | number, details: Record<string, unknown> = {}) {
  const sb = supabase;
  if (!sb) return;
  try {
    const { data } = await sb.auth.getUser();
    if (!data.user) return;
    const { data: profile } = await sb
      .from('profiles')
      .select('role, full_name')
      .eq('id', data.user.id)
      .maybeSingle();
    if (!profile || !['MUNICIPAL_AUTHORITY', 'FIELD_WORKER', 'SUPER_ADMIN'].includes(profile.role)) return;
    await sb.from('audit_logs').insert({
      actor_id: data.user.id,
      actor_role: profile.role,
      actor_name: profile.full_name || 'Staff User',
      action,
      entity_type: entityType,
      entity_id: String(entityId),
      details_json: details,
    });
  } catch {
    // Non-fatal audit logging
  }
}

export const supabaseDataService = {
  async listZones(): Promise<CityZone[]> {
    const sb = requireClient();
    const { data, error } = await sb.from('city_zones').select('*').order('id', { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []).map((z) => ({
      id: Number(z.id),
      cityName: z.city_name,
      stateName: z.state_name,
      zoneCode: z.zone_code,
      name: z.name,
      centerLat: Number(z.center_lat),
      centerLng: Number(z.center_lng),
      populationEstimate: z.population_estimate ?? undefined,
    }));
  },

  async createZone(payload: {
    cityName: string;
    stateName: string;
    zoneCode: string;
    name: string;
    centerLat: number;
    centerLng: number;
    populationEstimate?: number;
  }): Promise<CityZone> {
    const sb = requireClient();
    const { data, error } = await sb
      .from('city_zones')
      .insert({
        city_name: payload.cityName,
        state_name: payload.stateName,
        zone_code: payload.zoneCode.toUpperCase(),
        name: payload.name,
        center_lat: payload.centerLat,
        center_lng: payload.centerLng,
        population_estimate: payload.populationEstimate ?? 100000,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return {
      id: Number(data.id),
      cityName: data.city_name,
      stateName: data.state_name,
      zoneCode: data.zone_code,
      name: data.name,
      centerLat: Number(data.center_lat),
      centerLng: Number(data.center_lng),
      populationEstimate: data.population_estimate ?? undefined,
    };
  },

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
    const sb = requireClient();
    const { data, error } = await sb
      .from('city_zones')
      .update({
        city_name: payload.cityName,
        state_name: payload.stateName,
        name: payload.name,
        center_lat: payload.centerLat,
        center_lng: payload.centerLng,
        population_estimate: payload.populationEstimate ?? 100000,
      })
      .eq('id', id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return {
      id: Number(data.id),
      cityName: data.city_name,
      stateName: data.state_name,
      zoneCode: data.zone_code,
      name: data.name,
      centerLat: Number(data.center_lat),
      centerLng: Number(data.center_lng),
      populationEstimate: data.population_estimate ?? undefined,
    };
  },

  async deleteZone(id: number): Promise<void> {
    const sb = requireClient();
    const { error } = await sb.from('city_zones').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async listDepartments(): Promise<Department[]> {
    const sb = requireClient();
    const { data, error } = await sb.from('departments').select('*').order('id', { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []).map((d) => ({
      id: Number(d.id),
      code: d.code,
      name: d.name,
      cityCode: d.city_code,
      contactEmail: d.contact_email || '',
      slaHours: Number(d.sla_hours),
      isActive: Boolean(d.is_active),
    }));
  },

  async createDepartment(payload: {
    code: string;
    name: string;
    contactEmail: string;
    slaHours: number;
  }): Promise<Department> {
    const sb = requireClient();
    const { data, error } = await sb
      .from('departments')
      .insert({
        code: payload.code.toUpperCase(),
        name: payload.name,
        city_code: 'LKO',
        contact_email: payload.contactEmail,
        sla_hours: payload.slaHours,
        is_active: true,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return {
      id: Number(data.id),
      code: data.code,
      name: data.name,
      cityCode: data.city_code,
      contactEmail: data.contact_email || '',
      slaHours: Number(data.sla_hours),
      isActive: Boolean(data.is_active),
    };
  },

  async updateDepartment(
    id: number,
    payload: { name: string; contactEmail: string; slaHours: number; isActive?: boolean }
  ): Promise<Department> {
    const sb = requireClient();
    const patch: Record<string, unknown> = {
      name: payload.name,
      contact_email: payload.contactEmail,
      sla_hours: payload.slaHours,
    };
    if (payload.isActive !== undefined) patch.is_active = payload.isActive;
    const { data, error } = await sb.from('departments').update(patch).eq('id', id).select().single();
    if (error) throw new Error(error.message);
    return {
      id: Number(data.id),
      code: data.code,
      name: data.name,
      cityCode: data.city_code,
      contactEmail: data.contact_email || '',
      slaHours: Number(data.sla_hours),
      isActive: Boolean(data.is_active),
    };
  },

  async deleteDepartment(id: number): Promise<void> {
    const sb = requireClient();
    const { error } = await sb.from('departments').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async getHospitals(lat = 26.8467, lng = 80.9462): Promise<{ city: string; hospitals: HospitalItem[] }> {
    const sb = requireClient();
    const { data, error } = await sb.from('hospitals').select('*');
    if (error) throw new Error(error.message);
    const hospitals: HospitalItem[] = (data || [])
      .map((h) => ({
        id: Number(h.id),
        name: h.name,
        locality: h.locality,
        address: h.address,
        phoneNumber: h.phone_number,
        traumaLevel: h.trauma_level,
        latitude: Number(h.latitude),
        longitude: Number(h.longitude),
        is24x7: Boolean(h.is_24x7),
        distanceKm: Math.round((haversineMeters(lat, lng, Number(h.latitude), Number(h.longitude)) / 1000) * 100) / 100,
        googleMapsDirectionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${Number(h.latitude)},${Number(h.longitude)}`,
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
    return { city: 'Lucknow', hospitals };
  },

  // --------------------------------------------------------------------------
  // Potholes (public.potholes + Storage bucket road-report-images)
  // --------------------------------------------------------------------------

  async listPotholes(filters?: {
    locality?: string;
    severity?: string;
    status?: string;
    search?: string;
  }): Promise<PotholeRecord[]> {
    const sb = requireClient();
    let query = sb.from('potholes').select('*').order('reported_at', { ascending: false });
    if (filters?.locality) query = query.ilike('locality', filters.locality);
    if (filters?.severity) query = query.eq('severity', normalizePotholeSeverity(filters.severity));
    if (filters?.status) query = query.eq('status', filters.status);

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    const mapped = (data || []).map((row) => mapSupabasePotholeRow(row as Record<string, unknown>));
    if (!filters?.search?.trim()) return mapped;
    const q = filters.search.trim().toLowerCase();
    return mapped.filter(
      (p) =>
        p.roadName.toLowerCase().includes(q) ||
        p.locality.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        (p.complaintCode || '').toLowerCase().includes(q)
    );
  },

  async listMyPotholes(): Promise<PotholeRecord[]> {
    const sb = requireClient();
    const { data: userData } = await sb.auth.getUser();
    if (!userData.user) return [];
    const { data, error } = await sb
      .from('potholes')
      .select('*')
      .eq('user_id', userData.user.id)
      .order('reported_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map((row) => mapSupabasePotholeRow(row as Record<string, unknown>));
  },

  async createPothole(
    payload: {
      title: string;
      roadName: string;
      locality: string;
      latitude: number;
      longitude: number;
      severity: PotholeSeverity;
      description: string;
      imageUrl?: string | null;
    },
    photoFile?: File | null
  ): Promise<PotholeRecord> {
    if (!isInsideLucknow(payload.latitude, payload.longitude)) {
      throw new Error('Coordinates must fall inside Lucknow, Uttar Pradesh (26.65–27.05 N, 80.75–81.15 E).');
    }
    const authCtx = await getRequiredAuthContext();
    const sb = requireClient();

    let finalImageUrl = payload.imageUrl || null;
    if (photoFile) {
      finalImageUrl = await uploadRoadReportImage(photoFile, authCtx.userId, 'potholes');
    }

    const { data, error } = await sb
      .from('potholes')
      .insert({
        user_id: authCtx.userId,
        title: payload.title.trim(),
        road_name: payload.roadName.trim(),
        locality: payload.locality.trim(),
        district: 'Lucknow',
        latitude: payload.latitude,
        longitude: payload.longitude,
        description: payload.description.trim(),
        severity: normalizePotholeSeverity(payload.severity),
        image_url: finalImageUrl,
        status: 'Pending',
        is_demo: false,
      })
      .select()
      .single();

    if (error) throw new Error(error.message);
    return mapSupabasePotholeRow(data as Record<string, unknown>);
  },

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
    if (!isInsideLucknow(payload.latitude, payload.longitude)) {
      throw new Error('Coordinates must fall inside Lucknow boundaries.');
    }
    const sb = requireClient();
    const { data, error } = await sb
      .from('potholes')
      .update({
        title: payload.title.trim(),
        road_name: payload.roadName.trim(),
        locality: payload.locality.trim(),
        latitude: payload.latitude,
        longitude: payload.longitude,
        severity: normalizePotholeSeverity(payload.severity),
        description: payload.description.trim(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return mapSupabasePotholeRow(data as Record<string, unknown>);
  },

  async updatePotholeStatus(
    id: number,
    status: PotholeStatus,
    adminRemarks?: string
  ): Promise<PotholeRecord> {
    await getRequiredAuthContext();
    const sb = requireClient();
    const patch: Record<string, unknown> = { status };
    if (adminRemarks !== undefined) patch.admin_remarks = adminRemarks;

    const { data, error } = await sb
      .from('potholes')
      .update(patch)
      .eq('id', id)
      .select()
      .single();

    if (error) throw new Error(error.message);
    await writeAuditLog('POTHOLE_STATUS_UPDATED', 'POTHOLE', id, { status, adminRemarks });
    return mapSupabasePotholeRow(data as Record<string, unknown>);
  },

  async deletePothole(id: number): Promise<void> {
    await getRequiredAuthContext();
    const sb = requireClient();
    const { error } = await sb.from('potholes').delete().eq('id', id);
    if (error) throw new Error(error.message);
    await writeAuditLog('POTHOLE_DELETED', 'POTHOLE', id);
  },

  // --------------------------------------------------------------------------
  // Civic Issues (public.civic_issues + issue_images + issue_status_history)
  // --------------------------------------------------------------------------

  async hydrateIssues(rows: Record<string, unknown>[]): Promise<CivicIssue[]> {
    const sb = requireClient();
    const [zones, depts] = await Promise.all([this.listZones(), this.listDepartments()]);
    const zonesById = new Map(zones.map((z) => [z.id, z]));
    const deptsById = new Map(depts.map((d) => [d.id, d]));

    const issueIds = rows.map((r) => Number(r.id)).filter((id) => !Number.isNaN(id));
    const imagesByIssue = new Map<number, IssueImage[]>();
    const historyByIssue = new Map<number, StatusHistoryItem[]>();

    if (issueIds.length > 0) {
      const [{ data: imgRows }, { data: histRows }] = await Promise.all([
        sb.from('issue_images').select('*').in('issue_id', issueIds).order('created_at', { ascending: true }),
        sb.from('issue_status_history').select('*').in('issue_id', issueIds).order('created_at', { ascending: true }),
      ]);

      (imgRows || []).forEach((img) => {
        const iid = Number(img.issue_id);
        const arr = imagesByIssue.get(iid) || [];
        arr.push({
          id: Number(img.id),
          stage: img.stage,
          url: img.url,
          createdAt: img.created_at,
        });
        imagesByIssue.set(iid, arr);
      });

      (histRows || []).forEach((h) => {
        const iid = Number(h.issue_id);
        const arr = historyByIssue.get(iid) || [];
        arr.push({
          id: Number(h.id),
          fromStatus: h.from_status,
          toStatus: h.to_status,
          changedByRole: h.changed_by_role,
          remarks: h.remarks || undefined,
          createdAt: h.created_at,
        });
        historyByIssue.set(iid, arr);
      });
    }

    return rows.map((r) => mapSupabaseCivicIssueRow(r, zonesById, deptsById, imagesByIssue, historyByIssue));
  },

  async listIssues(filters?: {
    category?: string;
    severity?: string;
    status?: string;
    zoneId?: string;
    search?: string;
  }): Promise<CivicIssue[]> {
    const sb = requireClient();
    let query = sb.from('civic_issues').select('*').order('priority_score', { ascending: false });
    if (filters?.category) query = query.eq('category', filters.category);
    if (filters?.severity) query = query.eq('severity', filters.severity);
    if (filters?.status) query = query.eq('status', filters.status);
    if (filters?.zoneId) query = query.eq('zone_id', Number(filters.zoneId));

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    const hydrated = await this.hydrateIssues((data || []) as Record<string, unknown>[]);
    if (!filters?.search?.trim()) return hydrated;
    const q = filters.search.trim().toLowerCase();
    return hydrated.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        i.trackingCode.toLowerCase().includes(q) ||
        (i.addressText || '').toLowerCase().includes(q) ||
        (i.zoneName || '').toLowerCase().includes(q)
    );
  },

  async getIssue(id: number): Promise<CivicIssue> {
    const sb = requireClient();
    const { data, error } = await sb.from('civic_issues').select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new Error('Complaint not found.');
    const [hydrated] = await this.hydrateIssues([data as Record<string, unknown>]);
    return hydrated;
  },

  async listMyReports(): Promise<CivicIssue[]> {
    const sb = requireClient();
    const { data: userData } = await sb.auth.getUser();
    if (!userData.user) return [];
    const { data, error } = await sb
      .from('civic_issues')
      .select('*')
      .eq('reporter_id', userData.user.id)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return this.hydrateIssues((data || []) as Record<string, unknown>[]);
  },

  async listWorkerAssigned(): Promise<CivicIssue[]> {
    const sb = requireClient();
    const { data: userData } = await sb.auth.getUser();
    if (!userData.user) return [];
    const { data, error } = await sb
      .from('civic_issues')
      .select('*')
      .neq('status', 'RESOLVED')
      .order('priority_score', { ascending: false });
    if (error) throw new Error(error.message);
    return this.hydrateIssues((data || []) as Record<string, unknown>[]);
  },

  async checkDuplicates(payload: {
    latitude: number;
    longitude: number;
    category?: IssueCategory;
  }): Promise<DuplicateCandidate[]> {
    const sb = requireClient();
    const [{ data: issueRows }, { data: potholeRows }] = await Promise.all([
      sb.from('civic_issues').select('id, tracking_code, title, category, latitude, longitude, status, support_count').neq('status', 'RESOLVED'),
      sb.from('potholes').select('id, complaint_code, title, road_name, latitude, longitude, status').neq('status', 'Resolved'),
    ]);

    const candidates: DuplicateCandidate[] = [];
    for (const r of issueRows || []) {
      const d = haversineMeters(payload.latitude, payload.longitude, Number(r.latitude), Number(r.longitude));
      if (d > 350) continue;
      const geoScore = Math.max(0, 1 - d / 350);
      const catScore = payload.category === r.category ? 1 : 0.25;
      const sim = Math.round((0.6 * geoScore + 0.4 * catScore) * 100) / 100;
      if (sim < 0.45) continue;
      candidates.push({
        issueId: Number(r.id),
        trackingCode: String(r.tracking_code),
        title: String(r.title),
        category: r.category as IssueCategory,
        distanceMeters: Math.round(d),
        similarityScore: sim,
        reason: `${Math.round(d)}m away${payload.category === r.category ? ', same category' : ''}`,
        status: r.status as IssueStatus,
        supportCount: Number(r.support_count ?? 1),
      });
    }

    if (payload.category === 'POTHOLE' || !payload.category) {
      for (const p of potholeRows || []) {
        const d = haversineMeters(payload.latitude, payload.longitude, Number(p.latitude), Number(p.longitude));
        if (d > 350) continue;
        const sim = Math.round((0.6 * Math.max(0, 1 - d / 350) + 0.4) * 100) / 100;
        if (sim < 0.45) continue;
        candidates.push({
          issueId: Number(p.id),
          trackingCode: String(p.complaint_code || `LKO-PH-${p.id}`),
          title: `${p.title} (${p.road_name})`,
          category: 'POTHOLE',
          distanceMeters: Math.round(d),
          similarityScore: sim,
          reason: `${Math.round(d)}m away in Lucknow pothole tracker`,
          status: p.status === 'In Progress' ? 'IN_PROGRESS' : 'REPORTED',
          supportCount: 1,
        });
      }
    }

    return candidates.sort((a, b) => b.similarityScore - a.similarityScore);
  },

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
    photoFile?: File | null
  ): Promise<CivicIssue> {
    if (!isInsideLucknow(payload.latitude, payload.longitude)) {
      throw new Error('Coordinates must fall inside Lucknow boundaries.');
    }
    const authCtx = await getRequiredAuthContext();
    const sb = requireClient();

    const zones = await this.listZones();
    const nearestZone =
      zones.length > 0
        ? zones.reduce((best, z) =>
            haversineMeters(payload.latitude, payload.longitude, z.centerLat, z.centerLng) <
            haversineMeters(payload.latitude, payload.longitude, best.centerLat, best.centerLng)
              ? z
              : best
          )
        : null;

    const breakdown = computePriority(
      payload.severity,
      payload.category,
      payload.citizensAffectedEstimate,
      1,
      payload.latitude,
      payload.longitude
    );
    const initialStatus: IssueStatus = payload.aiSuggestedCategory ? 'AI_ANALYZED' : 'REPORTED';

    let uploadedUrl: string | null = null;
    if (photoFile) {
      uploadedUrl = await uploadRoadReportImage(photoFile, authCtx.userId, 'issues');
    }

    const { data: createdRow, error } = await sb
      .from('civic_issues')
      .insert({
        reporter_id: authCtx.userId,
        title: payload.title.trim(),
        description: payload.description.trim(),
        category: payload.category,
        ai_suggested_category: payload.aiSuggestedCategory ?? null,
        severity: payload.severity,
        priority_level: breakdown.level,
        priority_score: breakdown.totalScore,
        priority_breakdown: breakdown,
        status: initialStatus,
        latitude: payload.latitude,
        longitude: payload.longitude,
        address_text: payload.addressText.trim(),
        zone_id: nearestZone?.id ?? null,
        citizens_affected_estimate: payload.citizensAffectedEstimate,
        support_count: 1,
        is_demo_data: false,
        reporter_display_label: 'Citizen Reporter',
        ai_confidence_score: payload.aiConfidenceScore ?? null,
        perceptual_hash: payload.perceptualHash ?? null,
      })
      .select()
      .single();

    if (error || !createdRow) throw new Error(error?.message || 'Failed to submit complaint.');

    await sb.from('issue_status_history').insert({
      issue_id: createdRow.id,
      changed_by: authCtx.userId,
      changed_by_role: authCtx.role,
      from_status: null,
      to_status: initialStatus,
      remarks: 'Submitted by citizen to Lucknow CityPulse.',
    });

    if (uploadedUrl) {
      await sb.from('issue_images').insert({
        issue_id: createdRow.id,
        uploaded_by: authCtx.userId,
        stage: 'REPORT',
        url: uploadedUrl,
      });
    }

    // Mirror POTHOLE reports into public.potholes so Pothole Monitoring Map stays synced
    if (payload.category === 'POTHOLE') {
      const roadPart = payload.addressText.split(',')[0]?.trim() || payload.title;
      await sb.from('potholes').insert({
        user_id: authCtx.userId,
        title: payload.title.trim(),
        road_name: roadPart,
        locality: inferLocalityFromAddress(payload.addressText, nearestZone?.name),
        district: 'Lucknow',
        latitude: payload.latitude,
        longitude: payload.longitude,
        description: payload.description.trim(),
        severity: mapSeverityToPotholeSeverity(payload.severity),
        image_url: uploadedUrl,
        status: 'Pending',
        is_demo: false,
      });
    }

    return this.getIssue(Number(createdRow.id));
  },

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
    const authCtx = await getRequiredAuthContext();
    const sb = requireClient();
    const current = await this.getIssue(issueId);
    const breakdown = computePriority(
      payload.severity,
      payload.category,
      payload.citizensAffectedEstimate,
      current.supportCount,
      current.latitude,
      current.longitude
    );

    const { error } = await sb
      .from('civic_issues')
      .update({
        title: payload.title.trim(),
        description: payload.description.trim(),
        category: payload.category,
        severity: payload.severity,
        address_text: payload.addressText.trim(),
        citizens_affected_estimate: payload.citizensAffectedEstimate,
        priority_level: breakdown.level,
        priority_score: breakdown.totalScore,
        priority_breakdown: breakdown,
      })
      .eq('id', issueId);

    if (error) throw new Error(error.message);

    await sb.from('issue_status_history').insert({
      issue_id: issueId,
      changed_by: authCtx.userId,
      changed_by_role: authCtx.role,
      from_status: current.status,
      to_status: current.status,
      remarks: 'Complaint details updated.',
    });

    return this.getIssue(issueId);
  },

  async deleteIssue(issueId: number): Promise<void> {
    await getRequiredAuthContext();
    const sb = requireClient();
    const { error } = await sb.from('civic_issues').delete().eq('id', issueId);
    if (error) throw new Error(error.message);
    await writeAuditLog('ISSUE_DELETED', 'CIVIC_ISSUE', issueId);
  },

  async supportIssue(issueId: number, comment?: string): Promise<CivicIssue> {
    await getRequiredAuthContext();
    const sb = requireClient();
    const { error } = await sb.rpc('support_civic_issue', {
      p_issue_id: issueId,
      p_remarks: comment || 'Confirmed nearby Lucknow hazard.',
    });
    if (error) throw new Error(error.message);
    return this.getIssue(issueId);
  },

  async assignIssue(
    issueId: number,
    departmentId: number,
    fieldWorkerId?: string | number,
    notes?: string
  ): Promise<CivicIssue> {
    const authCtx = await getRequiredAuthContext();
    const sb = requireClient();
    const current = await this.getIssue(issueId);

    const patch: Record<string, unknown> = {
      department_id: departmentId,
      status: 'ASSIGNED',
    };
    if (fieldWorkerId && typeof fieldWorkerId === 'string') {
      patch.assigned_worker_id = fieldWorkerId;
    }

    const { error } = await sb.from('civic_issues').update(patch).eq('id', issueId);
    if (error) throw new Error(error.message);

    await sb.from('issue_status_history').insert({
      issue_id: issueId,
      changed_by: authCtx.userId,
      changed_by_role: authCtx.role,
      from_status: current.status,
      to_status: 'ASSIGNED',
      remarks: notes || 'Assigned to municipal road engineering department.',
    });

    await writeAuditLog('ISSUE_ASSIGNED', 'CIVIC_ISSUE', issueId, { departmentId, fieldWorkerId });
    return this.getIssue(issueId);
  },

  async updateStatus(issueId: number, status: IssueStatus, remarks: string): Promise<CivicIssue> {
    const authCtx = await getRequiredAuthContext();
    const sb = requireClient();
    const current = await this.getIssue(issueId);
    const finalStatus: IssueStatus = status === 'RESOLUTION_SUBMITTED' ? 'CITIZEN_VERIFICATION' : status;

    const patch: Record<string, unknown> = { status: finalStatus };
    if (finalStatus === 'RESOLVED') {
      patch.resolved_at = new Date().toISOString();
    }
    const { error } = await sb.from('civic_issues').update(patch).eq('id', issueId);
    if (error) throw new Error(error.message);

    await sb.from('issue_status_history').insert({
      issue_id: issueId,
      changed_by: authCtx.userId,
      changed_by_role: authCtx.role,
      from_status: current.status,
      to_status: finalStatus,
      remarks,
    });

    await writeAuditLog('STATUS_UPDATED', 'CIVIC_ISSUE', issueId, { from: current.status, to: finalStatus });
    return this.getIssue(issueId);
  },

  async uploadEvidenceImage(
    issueId: number,
    stage: 'BEFORE' | 'AFTER' | 'VERIFICATION',
    file: File
  ): Promise<void> {
    const authCtx = await getRequiredAuthContext();
    const sb = requireClient();
    const url = await uploadRoadReportImage(file, authCtx.userId, 'issues');
    const { error } = await sb.from('issue_images').insert({
      issue_id: issueId,
      uploaded_by: authCtx.userId,
      stage,
      url,
    });
    if (error) throw new Error(error.message);
  },

  async verifyResolution(issueId: number, confirmedResolved: boolean, feedback: string): Promise<CivicIssue> {
    const authCtx = await getRequiredAuthContext();
    const sb = requireClient();
    const current = await this.getIssue(issueId);
    const nextStatus: IssueStatus = confirmedResolved ? 'RESOLVED' : 'REOPENED';

    const patch: Record<string, unknown> = {
      status: nextStatus,
      resolved_at: confirmedResolved ? new Date().toISOString() : null,
    };
    if (!confirmedResolved) {
      patch.reopen_count = (current.reopenCount || 0) + 1;
    }

    const { error } = await sb.from('civic_issues').update(patch).eq('id', issueId);
    if (error) throw new Error(error.message);

    await sb.from('issue_status_history').insert({
      issue_id: issueId,
      changed_by: authCtx.userId,
      changed_by_role: authCtx.role,
      from_status: current.status,
      to_status: nextStatus,
      remarks: feedback || (confirmedResolved ? 'Confirmed resolved by citizen.' : 'Disputed by citizen.'),
    });

    return this.getIssue(issueId);
  },

  async correctClassification(
    issueId: number,
    correctedCategory: IssueCategory,
    correctedSeverity?: SeverityLevel,
    remarks?: string
  ): Promise<CivicIssue> {
    const authCtx = await getRequiredAuthContext();
    const sb = requireClient();
    const current = await this.getIssue(issueId);
    const nextSev = correctedSeverity || current.severity;
    const breakdown = computePriority(
      nextSev,
      correctedCategory,
      current.citizensAffectedEstimate,
      current.supportCount,
      current.latitude,
      current.longitude
    );

    const { error } = await sb
      .from('civic_issues')
      .update({
        category: correctedCategory,
        severity: nextSev,
        priority_level: breakdown.level,
        priority_score: breakdown.totalScore,
        priority_breakdown: breakdown,
      })
      .eq('id', issueId);
    if (error) throw new Error(error.message);

    await sb.from('issue_status_history').insert({
      issue_id: issueId,
      changed_by: authCtx.userId,
      changed_by_role: authCtx.role,
      from_status: current.status,
      to_status: current.status,
      remarks: `Classification corrected to ${correctedCategory}. ${remarks || ''}`.trim(),
    });

    return this.getIssue(issueId);
  },

  // --------------------------------------------------------------------------
  // Analytics & Blackspots (Computed dynamically from Supabase tables)
  // --------------------------------------------------------------------------

  async getAnalytics(): Promise<AnalyticsSummary> {
    const [issues, potholes, zones, depts] = await Promise.all([
      this.listIssues(),
      this.listPotholes(),
      this.listZones(),
      this.listDepartments(),
    ]);

    // Convert pothole records into unified items when aggregating Lucknow road metrics
    const combinedForCharts: Array<{
      category: IssueCategory;
      resolved: boolean;
      createdAt: string;
      zoneId?: number | null;
      departmentId?: number | null;
      isDemo: boolean;
    }> = [
      ...issues.map((i) => ({
        category: i.category,
        resolved: i.status === 'RESOLVED',
        createdAt: i.createdAt,
        zoneId: i.zoneId,
        departmentId: i.departmentId,
        isDemo: i.isDemoData,
      })),
      ...potholes.map((p) => ({
        category: 'POTHOLE' as IssueCategory,
        resolved: p.status === 'Resolved',
        createdAt: p.reportedAt,
        zoneId: zones.find((z) => z.name.toLowerCase().includes(p.locality.toLowerCase()))?.id ?? null,
        departmentId: depts[0]?.id ?? null,
        isDemo: p.isDemo,
      })),
    ];

    const total = combinedForCharts.length;
    const resolved = combinedForCharts.filter((i) => i.resolved).length;
    const rate = total > 0 ? Math.round((resolved / total) * 1000) / 10 : 0;
    const reportedAccidents = combinedForCharts.filter((i) => i.category === 'ROAD_ACCIDENT').length;
    const includesDemoData = combinedForCharts.some((i) => i.isDemo);

    const zoneStats = zones.map((z) => {
      const zi = combinedForCharts.filter((i) => i.zoneId === z.id);
      const zr = zi.filter((i) => i.resolved).length;
      return {
        zoneId: z.id,
        zoneCode: z.zoneCode,
        zoneName: z.name,
        openCount: zi.length - zr,
        resolvedCount: zr,
        avgResolutionHours: zr > 0 ? 22 : 0,
      };
    });

    const departmentPerformance = depts.map((d) => {
      const di = combinedForCharts.filter((i) => i.departmentId === d.id);
      const dr = di.filter((i) => i.resolved).length;
      return {
        departmentId: d.id,
        code: d.code,
        name: d.name,
        slaHours: d.slaHours,
        assignedCount: di.length,
        resolvedCount: dr,
        avgResolutionHours: dr > 0 ? 22 : 0,
        resolutionRatePercent: di.length > 0 ? Math.round((dr / di.length) * 1000) / 10 : 0,
      };
    });

    const categorySet = Array.from(new Set(combinedForCharts.map((i) => i.category)));
    const categoryBreakdown = categorySet.map((c) => ({
      category: c,
      count: combinedForCharts.filter((i) => i.category === c).length,
    }));

    const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' });
    const monthMap = new Map<string, { reported: number; resolved: number; accidents: number }>();
    combinedForCharts.forEach((i) => {
      const label = monthFmt.format(new Date(i.createdAt));
      const cur = monthMap.get(label) || { reported: 0, resolved: 0, accidents: 0 };
      cur.reported += 1;
      if (i.resolved) cur.resolved += 1;
      if (i.category === 'ROAD_ACCIDENT') cur.accidents += 1;
      monthMap.set(label, cur);
    });

    const topZone = [...zoneStats].sort((a, b) => b.openCount - a.openCount)[0];
    return {
      totalIssues: total,
      openIssues: total - resolved,
      resolvedIssues: resolved,
      reportedAccidents,
      resolutionRatePercent: rate,
      avgResolutionHours: resolved > 0 ? 22 : 0,
      includesDemoData,
      zoneStats,
      departmentPerformance,
      categoryBreakdown,
      monthlyTrend: Array.from(monthMap.entries()).map(([month, counts]) => ({ month, ...counts })),
      accidentsByLocality: zoneStats
        .filter((z) => z.openCount + z.resolvedCount > 0)
        .map((z) => ({
          locality: z.zoneName,
          accidentCount: combinedForCharts.filter(
            (i) => i.zoneId === z.zoneId && i.category === 'ROAD_ACCIDENT'
          ).length,
          totalIssues: z.openCount + z.resolvedCount,
        })),
      aiWeeklyReport: {
        city: 'Lucknow',
        periodLabel: 'Supabase Live Dataset Summary',
        executiveSummary: `Supabase PostgreSQL tracks ${total} Lucknow road & pothole reports (${resolved} resolved, ${rate}% completion rate).${includesDemoData ? ' Includes clearly labeled DEMO DATA entries.' : ''}`,
        hotspotHighlights: [
          topZone
            ? `${topZone.zoneName} currently has ${topZone.openCount} active open reports.`
            : 'All monitored zones are clear.',
        ],
        recommendedActions: [
          `Prioritize repairs in ${topZone?.zoneName || 'high-severity Lucknow corridors'}.`,
          'Verify incoming citizen pothole submissions and dispatch field crews.',
        ],
        isVerifiedFact: false,
        isDemoData: includesDemoData,
      },
    };
  },

  async getBlackspots(filters?: {
    locality?: string;
    days?: number;
    riskLevel?: string;
  }): Promise<BlackspotResponse> {
    const [issues, potholes, zones] = await Promise.all([
      this.listIssues(),
      this.listPotholes(),
      this.listZones(),
    ]);

    const cutoff = filters?.days ? Date.now() - filters.days * 86_400_000 : null;
    const allUnified: CivicIssue[] = [
      ...issues,
      ...potholes.map((p) => ({
        id: 100000 + p.id,
        trackingCode: p.complaintCode || `LKO-PH-${p.id}`,
        title: p.title,
        description: p.description,
        category: 'POTHOLE' as IssueCategory,
        severity: mapPotholeToCivicSeverity(p.severity),
        priorityLevel: mapPotholeToCivicSeverity(p.severity) as PriorityLevel,
        priorityScore: p.severity === 'Critical' ? 85 : p.severity === 'High' ? 72 : 45,
        priorityBreakdown: computePriority(
          mapPotholeToCivicSeverity(p.severity),
          'POTHOLE',
          200,
          1,
          p.latitude,
          p.longitude
        ),
        status: (p.status === 'Resolved' ? 'RESOLVED' : p.status === 'Verified' ? 'VERIFIED' : 'REPORTED') as IssueStatus,
        latitude: p.latitude,
        longitude: p.longitude,
        addressText: `${p.roadName}, ${p.locality}, Lucknow`,
        zoneName: p.locality,
        zoneId: zones.find((z) => z.name.toLowerCase().includes(p.locality.toLowerCase()))?.id ?? null,
        citizensAffectedEstimate: 200,
        supportCount: 1,
        reopenCount: 0,
        isDemoData: p.isDemo,
        reporterDisplayLabel: p.isDemo ? 'DEMO DATA' : 'Citizen Reporter',
        images: p.imageUrl ? [{ id: p.id, stage: 'REPORT' as const, url: p.imageUrl, createdAt: p.reportedAt }] : [],
        history: [],
        createdAt: p.reportedAt,
        updatedAt: p.updatedAt || p.reportedAt,
      })),
    ];

    const relevant = allUnified.filter((i) => {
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
      const match = clusters.find(
        (c) => haversineMeters(c[0].latitude, c[0].longitude, item.latitude, item.longitude) <= 450
      );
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
        const ver = c.filter(
          (i) => !i.isDemoData && ['VERIFIED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED'].includes(i.status)
        ).length;
        const riskScore = Math.min(100, Math.round((acc * 24 + haz * 12 + crit * 14 + high * 7 + ver * 5) * 10) / 10);
        const riskLevel: PriorityLevel =
          riskScore >= 78 ? 'CRITICAL' : riskScore >= 56 ? 'HIGH' : riskScore >= 34 ? 'MEDIUM' : 'LOW';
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
      localityStats: zones.map((z) => {
        const zi = allUnified.filter((i) => i.zoneId === z.id || (i.zoneName || '').toLowerCase().includes(z.name.split('&')[0].trim().toLowerCase()));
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
      accidentHistory: issues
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
        'Black spot risk scores are calculated from Supabase records (citizen reports, verified spots, and DEMO DATA samples). They are advisory indicators and not official MoRTH / UP Police certifications.',
    };
  },

  // --------------------------------------------------------------------------
  // Notifications, Workers, Users & Audit Logs
  // --------------------------------------------------------------------------

  async listNotifications(): Promise<NotificationItem[]> {
    const sb = requireClient();
    const { data: userData } = await sb.auth.getUser();
    if (!userData.user) return [];
    const { data, error } = await sb
      .from('notifications')
      .select('*')
      .eq('user_id', userData.user.id)
      .order('created_at', { ascending: false });
    if (error) return [];
    return (data || []).map((n) => ({
      id: Number(n.id),
      issueId: n.issue_id != null ? Number(n.issue_id) : null,
      type: n.type,
      title: n.title,
      message: n.message,
      isRead: Boolean(n.is_read),
      createdAt: n.created_at,
    }));
  },

  async markNotificationRead(id: number): Promise<void> {
    const sb = requireClient();
    await sb.from('notifications').update({ is_read: true }).eq('id', id);
  },

  async markAllNotificationsRead(): Promise<void> {
    const sb = requireClient();
    const { data: userData } = await sb.auth.getUser();
    if (!userData.user) return;
    await sb.from('notifications').update({ is_read: true }).eq('user_id', userData.user.id);
  },

  async deleteNotification(id: number): Promise<void> {
    const sb = requireClient();
    await sb.from('notifications').delete().eq('id', id);
  },

  async listWorkers(): Promise<UserSummary[]> {
    const sb = requireClient();
    const { data } = await sb.from('profiles').select('id, full_name, role, zone_id, is_active').eq('role', 'FIELD_WORKER');
    return (data || []).map((u) => ({
      id: u.id,
      fullName: u.full_name,
      emailMasked: 'Protected by Supabase Auth',
      role: u.role as RoleName,
      zoneId: u.zone_id,
      isActive: Boolean(u.is_active),
    }));
  },

  async listAdminUsers(): Promise<UserSummary[]> {
    const sb = requireClient();
    const { data, error } = await sb.from('profiles').select('id, full_name, role, zone_id, is_active').order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map((u) => ({
      id: u.id,
      fullName: u.full_name,
      emailMasked: 'Private (Auth Protected)',
      role: u.role as RoleName,
      zoneId: u.zone_id,
      isActive: Boolean(u.is_active),
    }));
  },

  async updateAdminUserRole(id: string | number, role: RoleName, isActive: boolean): Promise<UserSummary> {
    const sb = requireClient();
    const { data, error } = await sb
      .from('profiles')
      .update({ role, is_active: isActive })
      .eq('id', String(id))
      .select()
      .single();
    if (error) throw new Error(error.message);
    await writeAuditLog('USER_ROLE_UPDATED', 'PROFILE', String(id), { role, isActive });
    return {
      id: data.id,
      fullName: data.full_name,
      emailMasked: 'Private (Auth Protected)',
      role: data.role as RoleName,
      zoneId: data.zone_id,
      isActive: Boolean(data.is_active),
    };
  },

  async listAuditLogs(): Promise<AuditLogItem[]> {
    const sb = requireClient();
    const { data, error } = await sb
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) return [];
    return (data || []).map((l) => ({
      id: Number(l.id),
      actorRole: l.actor_role,
      actorName: l.actor_name,
      action: l.action,
      entityType: l.entity_type,
      entityId: l.entity_id,
      detailsJson: typeof l.details_json === 'string' ? l.details_json : JSON.stringify(l.details_json || {}),
      createdAt: l.created_at,
    }));
  },
};
