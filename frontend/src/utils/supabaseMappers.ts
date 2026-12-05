import {
  CityZone,
  CivicIssue,
  Department,
  IssueCategory,
  IssueImage,
  IssueStatus,
  PotholeRecord,
  PotholeSeverity,
  PotholeStatus,
  PriorityBreakdown,
  PriorityLevel,
  SeverityLevel,
  StatusHistoryItem,
} from '../types/citypulse';

export function normalizePotholeSeverity(raw: unknown): PotholeSeverity {
  const s = String(raw || 'Medium').trim().toLowerCase();
  if (s === 'critical') return 'Critical';
  if (s === 'high') return 'High';
  if (s === 'low') return 'Low';
  return 'Medium';
}

export function normalizePotholeStatus(raw: unknown): PotholeStatus {
  const s = String(raw || 'Pending').trim().toLowerCase();
  if (s === 'verified') return 'Verified';
  if (s === 'in progress' || s === 'in_progress') return 'In Progress';
  if (s === 'resolved') return 'Resolved';
  if (s === 'rejected') return 'Rejected';
  return 'Pending';
}

export function mapSupabasePotholeRow(row: Record<string, unknown>): PotholeRecord {
  return {
    id: Number(row.id),
    complaintCode: row.complaint_code ? String(row.complaint_code) : undefined,
    userId: row.user_id ? String(row.user_id) : null,
    title: String(row.title || row.road_name || 'Lucknow Pothole Report'),
    roadName: String(row.road_name || ''),
    locality: String(row.locality || ''),
    district: String(row.district || 'Lucknow'),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    severity: normalizePotholeSeverity(row.severity),
    status: normalizePotholeStatus(row.status),
    description: String(row.description || ''),
    imageUrl: row.image_url ? String(row.image_url) : null,
    adminRemarks: row.admin_remarks ? String(row.admin_remarks) : null,
    reportedAt: String(row.reported_at || row.created_at || new Date().toISOString()),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
    isDemo: Boolean(row.is_demo),
  };
}

export function mapSupabaseCivicIssueRow(
  row: Record<string, unknown>,
  zonesById: Map<number, CityZone>,
  deptsById: Map<number, Department>,
  imagesByIssue: Map<number, IssueImage[]>,
  historyByIssue: Map<number, StatusHistoryItem[]>
): CivicIssue {
  const id = Number(row.id);
  const zoneId = row.zone_id != null ? Number(row.zone_id) : null;
  const deptId = row.department_id != null ? Number(row.department_id) : null;
  const breakdownRaw = (row.priority_breakdown || {}) as Partial<PriorityBreakdown>;
  const priorityLevel = String(row.priority_level || 'MEDIUM') as PriorityLevel;
  const priorityScore = Number(row.priority_score ?? 50);

  return {
    id,
    trackingCode: String(row.tracking_code || `LKO-RD-${id}`),
    reporterId: row.reporter_id ? String(row.reporter_id) : null,
    title: String(row.title || ''),
    description: String(row.description || ''),
    category: String(row.category || 'OTHER') as IssueCategory,
    aiSuggestedCategory: row.ai_suggested_category ? (String(row.ai_suggested_category) as IssueCategory) : null,
    severity: String(row.severity || 'MEDIUM') as SeverityLevel,
    priorityLevel,
    priorityScore,
    priorityBreakdown: {
      totalScore: breakdownRaw.totalScore ?? priorityScore,
      level: breakdownRaw.level ?? priorityLevel,
      severityScore: breakdownRaw.severityScore ?? 15,
      safetyRiskScore: breakdownRaw.safetyRiskScore ?? 10,
      citizensAffectedScore: breakdownRaw.citizensAffectedScore ?? 10,
      durationScore: breakdownRaw.durationScore ?? 5,
      proximityScore: breakdownRaw.proximityScore ?? 5,
      supportScore: breakdownRaw.supportScore ?? 5,
      nearestSensitiveLandmark: breakdownRaw.nearestSensitiveLandmark || 'Lucknow Arterial Corridor',
    },
    status: String(row.status || 'REPORTED') as IssueStatus,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    addressText: row.address_text ? String(row.address_text) : '',
    zoneId,
    zoneName: zoneId != null ? zonesById.get(zoneId)?.name || 'Lucknow' : 'Lucknow',
    departmentId: deptId,
    departmentName: deptId != null ? deptsById.get(deptId)?.name || null : null,
    assignedWorkerId: row.assigned_worker_id ? String(row.assigned_worker_id) : null,
    assignedWorkerName: row.assigned_worker_id ? 'Assigned Road Crew' : null,
    citizensAffectedEstimate: Number(row.citizens_affected_estimate ?? 50),
    supportCount: Number(row.support_count ?? 1),
    reopenCount: Number(row.reopen_count ?? 0),
    isDemoData: Boolean(row.is_demo_data),
    reporterDisplayLabel: String(row.reporter_display_label || 'Lucknow Citizen'),
    images: imagesByIssue.get(id) || [],
    history: historyByIssue.get(id) || [],
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || row.created_at || new Date().toISOString()),
    resolvedAt: row.resolved_at ? String(row.resolved_at) : null,
  };
}
