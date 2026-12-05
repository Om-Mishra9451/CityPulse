import { CivicIssue } from '../types/citypulse';
import {
  AccountabilityFailureCategory,
  AccountabilityTicket,
  AuthorityAssignmentRecord,
  FieldInspectionRecord,
} from '../types/civicIntelligence';

export const ACCOUNTABILITY_FAILURE_LABELS: Record<AccountabilityFailureCategory, string> = {
  NO_ACTION_TAKEN: 'No action taken past SLA deadline',
  FALSE_RESOLUTION_MARKED: 'False resolution marked without physical repair',
  FIELD_INSPECTION_NOT_CONDUCTED: 'Field inspection not conducted on site',
  POOR_QUALITY_REPAIR: 'Poor-quality / sub-standard road repair',
  REPEATEDLY_IGNORED: 'Complaint repeatedly ignored or stalled',
  UNPROFESSIONAL_BEHAVIOUR: 'Unprofessional field staff conduct',
};

export const LIFECYCLE_STAGES = [
  'Submitted',
  'Verified',
  'Assigned',
  'Field Inspection',
  'Work in Progress',
  'Resolved',
  'Citizen Confirmation',
] as const;

export function mapIssueToLifecycleIndex(
  issue: CivicIssue,
  inspections: FieldInspectionRecord[]
): number {
  const issueIdStr = String(issue.id);
  if (issue.status === 'CITIZEN_VERIFICATION') return 6;
  if (issue.status === 'RESOLVED') return 5;
  if (issue.status === 'IN_PROGRESS') return 4;
  const hasInspection = inspections.some(
    (insp) => insp.issueId === issueIdStr && (insp.inspectionStatus === 'IN_PROGRESS' || insp.inspectionStatus === 'COMPLETED')
  );
  if (hasInspection) return 3;
  if (issue.status === 'ASSIGNED' || issue.assignedWorkerId || issue.departmentName) return 2;
  if (issue.status === 'VERIFIED' || issue.history?.some((h) => h.toStatus === 'VERIFIED')) return 1;
  return 0;
}

export function isIssueOverdue(
  issue: CivicIssue,
  assignment?: AuthorityAssignmentRecord,
  now = new Date()
): boolean {
  if (issue.status === 'RESOLVED' || issue.status === 'REJECTED') {
    return false;
  }
  const deadlineIso = assignment?.slaDeadlineAt || issue.slaDeadlineAt;
  if (deadlineIso) {
    return new Date(deadlineIso).getTime() < now.getTime();
  }
  // Fallback SLA: 72 hours for open un-resolved infrastructure complaints
  const createdMs = new Date(issue.createdAt).getTime();
  const elapsedHours = (now.getTime() - createdMs) / 3600000;
  return Number.isFinite(elapsedHours) && elapsedHours > 72;
}

export interface DepartmentAccountabilityMetrics {
  departmentName: string;
  assignedCount: number;
  pendingCount: number;
  overdueCount: number;
  resolvedCount: number;
  reopenedCount: number;
  escalatedCount: number;
  accountabilityTicketsCount: number;
  avgResolutionHours: number;
}

export function computeDepartmentAccountabilityMetrics(
  issues: CivicIssue[],
  assignments: AuthorityAssignmentRecord[],
  tickets: AccountabilityTicket[]
): DepartmentAccountabilityMetrics[] {
  const byDept = new Map<
    string,
    {
      assigned: number;
      pending: number;
      overdue: number;
      resolved: number;
      reopened: number;
      escalated: number;
      tickets: number;
      resolutionHours: number[];
    }
  >();

  const ensureDept = (name: string) => {
    const key = name || 'Lucknow Municipal Corporation (LMC)';
    if (!byDept.has(key)) {
      byDept.set(key, {
        assigned: 0,
        pending: 0,
        overdue: 0,
        resolved: 0,
        reopened: 0,
        escalated: 0,
        tickets: 0,
        resolutionHours: [],
      });
    }
    return byDept.get(key)!;
  };

  for (const issue of issues) {
    const issueIdStr = String(issue.id);
    const dept = ensureDept(issue.departmentName || 'Lucknow Municipal Corporation (LMC)');
    const assignment = assignments.find((a) => a.issueId === issueIdStr);
    if (issue.departmentName || issue.assignedWorkerId || assignment) {
      dept.assigned += 1;
    }
    if (issue.status === 'RESOLVED' || issue.status === 'CITIZEN_VERIFICATION') {
      dept.resolved += 1;
      if (issue.resolvedAt) {
        const hrs = Math.max(
          1,
          Math.round((new Date(issue.resolvedAt).getTime() - new Date(issue.createdAt).getTime()) / 3600000)
        );
        if (Number.isFinite(hrs)) dept.resolutionHours.push(hrs);
      }
    } else if (issue.status !== 'REJECTED') {
      dept.pending += 1;
    }

    if (isIssueOverdue(issue, assignment)) {
      dept.overdue += 1;
    }
    if (issue.status === 'REOPENED' || (issue.reopenCount ?? 0) > 0) {
      dept.reopened += 1;
    }
    if (issue.escalated || (issue.escalationLevel ?? 0) > 0) {
      dept.escalated += 1;
    }
  }

  for (const ticket of tickets) {
    const dept = ensureDept(ticket.departmentName);
    dept.tickets += 1;
  }

  return Array.from(byDept.entries())
    .map(([departmentName, row]) => ({
      departmentName,
      assignedCount: row.assigned,
      pendingCount: row.pending,
      overdueCount: row.overdue,
      resolvedCount: row.resolved,
      reopenedCount: row.reopened,
      escalatedCount: row.escalated,
      accountabilityTicketsCount: row.tickets,
      avgResolutionHours:
        row.resolutionHours.length > 0
          ? Math.round(row.resolutionHours.reduce((s, v) => s + v, 0) / row.resolutionHours.length)
          : 0,
    }))
    .sort((a, b) => b.overdueCount + b.accountabilityTicketsCount - (a.overdueCount + a.accountabilityTicketsCount));
}
