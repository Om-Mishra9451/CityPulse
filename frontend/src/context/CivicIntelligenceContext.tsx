import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CivicIssue, LUCKNOW_LOCALITIES } from '../types/citypulse';
import {
  AccountabilityFailureCategory,
  AccountabilityTicket,
  AccountabilityTicketStatus,
  AuthorityAssignmentRecord,
  CivicScoreHistoryEntry,
  CivicTrustProfile,
  DuplicateMatchRecord,
  EnvironmentalAlertRecord,
  FieldInspectionRecord,
  OverpassRoadWay,
  ReportGuardStatus,
  ReportGuardVerification,
  TrustEventType,
} from '../types/civicIntelligence';
import {
  DEMO_ACCOUNTABILITY_TICKETS,
  DEMO_AUTHORITY_ASSIGNMENTS,
  DEMO_AUTHORITY_PROFILES,
  DEMO_CITIZEN_TRUST_PROFILES,
  DEMO_CIVIC_ISSUES,
  DEMO_DUPLICATE_MATCHES,
  DEMO_ENVIRONMENTAL_ALERTS,
  DEMO_FIELD_INSPECTIONS,
  DEMO_FIELD_WORKER_PROFILES,
  DEMO_SCORE_HISTORY,
  DEMO_VERIFICATIONS,
} from '../data/civicIntelligenceDemoData';
import { RunReportGuardInput, runReportGuardVerification } from '../services/reportGuardService';
import { applyTrustScoreEvent, getTrustLevelFromScore, reversePenaltyEntry } from '../services/civicTrustService';
import { FALLBACK_LUCKNOW_ROADS, fetchLucknowRoadNetwork } from '../services/environmentalApiService';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';
import { useAuth } from './AuthContext';

interface CivicIntelligenceContextValue {
  demoMode: boolean;
  setDemoMode: (next: boolean) => void;
  demoIssues: CivicIssue[];
  verifications: ReportGuardVerification[];
  duplicateMatches: DuplicateMatchRecord[];
  trustProfiles: CivicTrustProfile[];
  authorityProfiles: CivicTrustProfile[];
  fieldWorkerProfiles: CivicTrustProfile[];
  scoreHistory: CivicScoreHistoryEntry[];
  accountabilityTickets: AccountabilityTicket[];
  assignments: AuthorityAssignmentRecord[];
  inspections: FieldInspectionRecord[];
  environmentalAlerts: EnvironmentalAlertRecord[];
  overpassRoads: OverpassRoadWay[];
  roadsLoading: boolean;
  roadsStatusLabel: string;
  refreshOverpassRoads: (forceRefresh?: boolean) => Promise<void>;
  runAndRecordReportGuard: (
    input: RunReportGuardInput
  ) => Promise<{ verification: ReportGuardVerification; duplicateMatches: DuplicateMatchRecord[] }>;
  reviewVerificationDecision: (
    issueId: string,
    decision: 'APPROVED_VERIFIED' | 'CONFIRMED_DUPLICATE' | 'REJECTED_AFTER_REVIEW',
    notes?: string
  ) => Promise<void>;
  reviewDuplicateMatch: (dupId: string, status: 'CONFIRMED_DUPLICATE' | 'NOT_DUPLICATE') => void;
  awardTrustEvent: (payload: {
    userId: string;
    eventType: Exclude<TrustEventType, 'INITIAL_BASELINE' | 'PENALTY_REVERSAL'>;
    reason: string;
    humanConfirmed: boolean;
    issueId?: string;
    issueTitle?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  submitScoreAppeal: (historyEntryId: string, appealNotes: string) => Promise<void>;
  reviewPenaltyAppeal: (
    historyEntryId: string,
    decision: 'APPROVED_REVERSAL' | 'REJECTED',
    adminNotes: string
  ) => Promise<void>;
  fileAccountabilityTicket: (payload: {
    linkedIssueId: string | null;
    linkedIssueTitle?: string | null;
    failureCategory: AccountabilityFailureCategory;
    description: string;
    evidenceNotes: string;
    evidenceUrl?: string | null;
    departmentName: string;
    locality: string;
  }) => Promise<AccountabilityTicket>;
  moderateAccountabilityTicket: (
    ticketId: string,
    status: AccountabilityTicketStatus,
    moderatorNotes: string
  ) => Promise<void>;
  reopenComplaintWithEscalation: (issueId: number | string, reason: string) => Promise<void>;
  assignOfficerWithSla: (payload: {
    issueId: number | string;
    departmentName: string;
    officerName: string;
    officerId?: string;
    slaHours: number;
  }) => Promise<void>;
  logFieldInspection: (payload: {
    issueId: number | string;
    issueTitle: string;
    locality: string;
    inspectionStatus: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'NO_SHOW_REPORTED';
    findings: string;
    repairProgressPct: number;
    beforePhotoUrl?: string | null;
    afterPhotoUrl?: string | null;
  }) => Promise<void>;
  getVerificationForIssue: (issueId: number | string) => ReportGuardVerification | undefined;
  currentUserTrustProfile: CivicTrustProfile | null;
}

const CivicIntelligenceContext = createContext<CivicIntelligenceContextValue | null>(null);

export const CivicIntelligenceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [demoMode, setDemoMode] = useState<boolean>(true);
  const [liveIssues] = useState<CivicIssue[]>([]);
  const [demoIssuesState, setDemoIssuesState] = useState<CivicIssue[]>(DEMO_CIVIC_ISSUES);

  const [verificationsState, setVerificationsState] = useState<ReportGuardVerification[]>(DEMO_VERIFICATIONS);
  const [duplicateMatchesState, setDuplicateMatchesState] = useState<DuplicateMatchRecord[]>(DEMO_DUPLICATE_MATCHES);
  const [trustProfilesState, setTrustProfilesState] = useState<CivicTrustProfile[]>(DEMO_CITIZEN_TRUST_PROFILES);
  const [scoreHistoryState, setScoreHistoryState] = useState<CivicScoreHistoryEntry[]>(DEMO_SCORE_HISTORY);
  const [accountabilityTicketsState, setAccountabilityTicketsState] =
    useState<AccountabilityTicket[]>(DEMO_ACCOUNTABILITY_TICKETS);
  const [assignmentsState, setAssignmentsState] = useState<AuthorityAssignmentRecord[]>(DEMO_AUTHORITY_ASSIGNMENTS);
  const [inspectionsState, setInspectionsState] = useState<FieldInspectionRecord[]>(DEMO_FIELD_INSPECTIONS);
  const [environmentalAlertsState] = useState<EnvironmentalAlertRecord[]>(DEMO_ENVIRONMENTAL_ALERTS);

  const [overpassRoads, setOverpassRoads] = useState<OverpassRoadWay[]>(FALLBACK_LUCKNOW_ROADS);
  const [roadsLoading, setRoadsLoading] = useState(false);
  const [roadsStatusLabel, setRoadsStatusLabel] = useState('Cached Lucknow Road Network');

  const refreshOverpassRoads = useCallback(async (forceRefresh = false) => {
    setRoadsLoading(true);
    try {
      const res = await fetchLucknowRoadNetwork({ forceRefresh });
      setOverpassRoads(res.roads);
      if (res.usedFallback) {
        setRoadsStatusLabel('Offline Lucknow Road Fallback (Overpass rate-limited/unavailable)');
      } else if (res.fromCache) {
        setRoadsStatusLabel(`OpenStreetMap Overpass Cached (${res.roads.length} roads)`);
      } else {
        setRoadsStatusLabel(`OpenStreetMap Overpass Live (${res.roads.length} roads)`);
      }
    } finally {
      setRoadsLoading(false);
    }
  }, []);

  useEffect(() => {
    // Load Overpass network lazily once in the background
    void refreshOverpassRoads(false);
  }, [refreshOverpassRoads]);

  // Ensure current logged-in user has a visible Civic Trust Profile without mutating DB directly
  const currentUserTrustProfile = useMemo<CivicTrustProfile | null>(() => {
    if (!user) return null;
    const userIdStr = String(user.id);
    const existing = trustProfilesState.find((p) => p.userId === userIdStr || p.email === user.emailMasked);
    if (existing) return existing;
    return {
      userId: userIdStr,
      fullName: user.fullName,
      email: user.emailMasked,
      role: user.role,
      locality: user.zoneName || LUCKNOW_LOCALITIES[0],
      departmentName: user.departmentName || undefined,
      civicTrustScore: 50,
      trustLevel: getTrustLevelFromScore(50),
      verifiedComplaintsCount: 0,
      confirmedAbuseCount: 0,
      requiresAdditionalVerification: false,
      restrictedUntil: null,
      isDemo: false,
    };
  }, [user, trustProfilesState]);

  const demoIssues = useMemo(
    () => (demoMode ? demoIssuesState : liveIssues),
    [demoMode, demoIssuesState, liveIssues]
  );

  const verifications = useMemo(
    () => (demoMode ? verificationsState : verificationsState.filter((v) => !v.isDemo)),
    [demoMode, verificationsState]
  );

  const duplicateMatches = useMemo(
    () => (demoMode ? duplicateMatchesState : duplicateMatchesState.filter((d) => !d.isDemo)),
    [demoMode, duplicateMatchesState]
  );

  const trustProfiles = useMemo(() => {
    const base = demoMode ? trustProfilesState : trustProfilesState.filter((p) => !p.isDemo);
    if (currentUserTrustProfile && !base.some((p) => p.userId === currentUserTrustProfile.userId)) {
      return [currentUserTrustProfile, ...base];
    }
    return base;
  }, [demoMode, trustProfilesState, currentUserTrustProfile]);

  const scoreHistory = useMemo(
    () => (demoMode ? scoreHistoryState : scoreHistoryState.filter((s) => !s.isDemo)),
    [demoMode, scoreHistoryState]
  );

  const accountabilityTickets = useMemo(
    () => (demoMode ? accountabilityTicketsState : accountabilityTicketsState.filter((t) => !t.isDemo)),
    [demoMode, accountabilityTicketsState]
  );

  const assignments = useMemo(
    () => (demoMode ? assignmentsState : assignmentsState.filter((a) => !a.isDemo)),
    [demoMode, assignmentsState]
  );

  const inspections = useMemo(
    () => (demoMode ? inspectionsState : inspectionsState.filter((i) => !i.isDemo)),
    [demoMode, inspectionsState]
  );

  const environmentalAlerts = useMemo(
    () => (demoMode ? environmentalAlertsState : environmentalAlertsState.filter((a) => !a.isDemo)),
    [demoMode, environmentalAlertsState]
  );

  const runAndRecordReportGuard = useCallback(async (input: RunReportGuardInput) => {
    const result = await runReportGuardVerification(input);
    const taggedVerification: ReportGuardVerification = {
      ...result.verification,
      isDemo: false,
    };
    const taggedDups = result.duplicateMatches.map((d) => ({ ...d, isDemo: false }));

    setVerificationsState((prev) => [taggedVerification, ...prev.filter((v) => v.issueId !== taggedVerification.issueId)]);
    if (taggedDups.length > 0) {
      setDuplicateMatchesState((prev) => [...taggedDups, ...prev]);
    }

    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.functions.invoke('reportguard-verify', {
          body: {
            issueId: input.issueId,
            pHash: taggedVerification.pHash,
            exifMetadata: taggedVerification.exif,
            aiClassification: {
              predictedCategory: input.category,
              confidence: taggedVerification.aiConfidence,
              provider: taggedVerification.aiProvider,
              isSimulated: taggedVerification.isSimulatedAi,
            },
            submittedLatitude: input.latitude,
            submittedLongitude: input.longitude,
            submittedCategory: input.category,
          },
        });
      } catch {
        // Non-blocking fallback when Edge Functions are not yet deployed
      }
    }

    return { verification: taggedVerification, duplicateMatches: taggedDups };
  }, []);

  const reviewVerificationDecision = useCallback(
    async (
      issueId: string,
      decision: 'APPROVED_VERIFIED' | 'CONFIRMED_DUPLICATE' | 'REJECTED_AFTER_REVIEW',
      notes?: string
    ) => {
      const nextStatus: ReportGuardStatus =
        decision === 'APPROVED_VERIFIED'
          ? 'Verified'
          : decision === 'CONFIRMED_DUPLICATE'
            ? 'Potential duplicate'
            : 'Rejected after review';

      const humanStatus =
        decision === 'APPROVED_VERIFIED'
          ? 'Approved Verified'
          : decision === 'CONFIRMED_DUPLICATE'
            ? 'Confirmed Duplicate'
            : 'Rejected After Review';

      setVerificationsState((prev) =>
        prev.map((v) =>
          v.issueId === issueId
            ? {
                ...v,
                verificationStatus: nextStatus,
                humanReviewStatus: humanStatus,
                reviewedBy: user?.fullName || 'Authority Moderator',
                reviewedAt: new Date().toISOString(),
                explanation: notes?.trim() ? `${notes.trim()} (${v.explanation})` : v.explanation,
              }
            : v
        )
      );

      setDemoIssuesState((prev) =>
        prev.map((issue) =>
          String(issue.id) === issueId
            ? {
                ...issue,
                verificationStatus: nextStatus,
                status:
                  decision === 'APPROVED_VERIFIED' && issue.status === 'REPORTED'
                    ? 'VERIFIED'
                    : decision === 'REJECTED_AFTER_REVIEW'
                      ? 'REJECTED'
                      : issue.status,
              }
            : issue
        )
      );

      if (isSupabaseConfigured && supabase) {
        try {
          await supabase.functions.invoke('reportguard-verify', {
            body: { issueId, humanReviewDecision: decision, reviewerNotes: notes },
          });
        } catch {
          // Local/demo state already updated
        }
      }
    },
    [user]
  );

  const reviewDuplicateMatch = useCallback(
    (dupId: string, status: 'CONFIRMED_DUPLICATE' | 'NOT_DUPLICATE') => {
      setDuplicateMatchesState((prev) =>
        prev.map((d) => (d.id === dupId ? { ...d, reviewStatus: status } : d))
      );
    },
    []
  );

  const awardTrustEvent = useCallback(
    async (payload: {
      userId: string;
      eventType: Exclude<TrustEventType, 'INITIAL_BASELINE' | 'PENALTY_REVERSAL'>;
      reason: string;
      humanConfirmed: boolean;
      issueId?: string;
      issueTitle?: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      const target =
        trustProfilesState.find((p) => p.userId === payload.userId) ||
        (currentUserTrustProfile?.userId === payload.userId ? currentUserTrustProfile : null);
      if (!target) {
        return { ok: false, error: 'Citizen profile not found.' };
      }

      try {
        const { updatedProfile, historyEntry } = applyTrustScoreEvent({
          profile: target,
          eventType: payload.eventType,
          reason: payload.reason,
          humanConfirmed: payload.humanConfirmed,
          issueId: payload.issueId,
          issueTitle: payload.issueTitle,
          reviewedBy: user?.fullName || 'Moderator',
        });

        setTrustProfilesState((prev) => {
          const exists = prev.some((p) => p.userId === updatedProfile.userId);
          return exists
            ? prev.map((p) => (p.userId === updatedProfile.userId ? updatedProfile : p))
            : [updatedProfile, ...prev];
        });
        setScoreHistoryState((prev) => [historyEntry, ...prev]);

        if (isSupabaseConfigured && supabase) {
          try {
            await supabase.functions.invoke('trust-score-action', {
              body: {
                action: 'AWARD_EVENT',
                targetUserId: payload.userId,
                issueId: payload.issueId,
                eventType: payload.eventType,
                reason: payload.reason,
                humanConfirmed: payload.humanConfirmed,
              },
            });
          } catch {
            // Non-blocking fallback
          }
        }
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Unable to update trust score.' };
      }
    },
    [trustProfilesState, currentUserTrustProfile, user]
  );

  const submitScoreAppeal = useCallback(async (historyEntryId: string, appealNotes: string) => {
    setScoreHistoryState((prev) =>
      prev.map((entry) =>
        entry.id === historyEntryId
          ? { ...entry, appealStatus: 'PENDING_APPEAL', appealNotes: appealNotes.trim() }
          : entry
      )
    );

    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.functions.invoke('trust-score-action', {
          body: { action: 'SUBMIT_APPEAL', historyEntryId, appealText: appealNotes },
        });
      } catch {
        // Non-blocking
      }
    }
  }, []);

  const reviewPenaltyAppeal = useCallback(
    async (historyEntryId: string, decision: 'APPROVED_REVERSAL' | 'REJECTED', adminNotes: string) => {
      const entry = scoreHistoryState.find((e) => e.id === historyEntryId);
      if (!entry) return;

      if (decision === 'REJECTED') {
        setScoreHistoryState((prev) =>
          prev.map((e) => (e.id === historyEntryId ? { ...e, appealStatus: 'REJECTED' } : e))
        );
      } else {
        const profile = trustProfilesState.find((p) => p.userId === entry.userId);
        if (profile && entry.delta < 0 && entry.appealStatus !== 'REVERSED') {
          const { updatedProfile, updatedPenaltyEntry, reversalEntry } = reversePenaltyEntry(
            profile,
            entry,
            user?.fullName || 'Super Admin',
            adminNotes
          );
          setTrustProfilesState((prev) =>
            prev.map((p) => (p.userId === updatedProfile.userId ? updatedProfile : p))
          );
          setScoreHistoryState((prev) => [
            reversalEntry,
            ...prev.map((e) => (e.id === historyEntryId ? updatedPenaltyEntry : e)),
          ]);
        }
      }

      if (isSupabaseConfigured && supabase) {
        try {
          await supabase.functions.invoke('trust-score-action', {
            body: { action: 'REVIEW_APPEAL', historyEntryId, reviewDecision: decision, reason: adminNotes },
          });
        } catch {
          // Non-blocking
        }
      }
    },
    [scoreHistoryState, trustProfilesState, user]
  );

  const fileAccountabilityTicket = useCallback(
    async (payload: {
      linkedIssueId: string | null;
      linkedIssueTitle?: string | null;
      failureCategory: AccountabilityFailureCategory;
      description: string;
      evidenceNotes: string;
      evidenceUrl?: string | null;
      departmentName: string;
      locality: string;
    }): Promise<AccountabilityTicket> => {
      const ticket: AccountabilityTicket = {
        id: `ACC-${Math.floor(200 + Math.random() * 799)}`,
        linkedIssueId: payload.linkedIssueId,
        linkedIssueTitle: payload.linkedIssueTitle ?? null,
        reporterId: String(user?.id || 'demo-cit-01'),
        reporterName: user?.fullName || 'Lucknow Citizen',
        locality: payload.locality,
        failureCategory: payload.failureCategory,
        description: payload.description.trim(),
        evidenceNotes: payload.evidenceNotes.trim(),
        evidenceUrl: payload.evidenceUrl || null,
        departmentName: payload.departmentName,
        status: 'OPEN',
        createdAt: new Date().toISOString(),
        isDemo: false,
      };

      setAccountabilityTicketsState((prev) => [ticket, ...prev]);

      if (payload.linkedIssueId) {
        setDemoIssuesState((prev) =>
          prev.map((i) =>
            String(i.id) === payload.linkedIssueId ? { ...i, escalated: true, escalationLevel: 1 } : i
          )
        );
      }

      if (isSupabaseConfigured && supabase) {
        try {
          await supabase.functions.invoke('escalation-action', {
            body: {
              action: 'FILE_ACCOUNTABILITY_TICKET',
              linkedIssueId: payload.linkedIssueId,
              failureCategory: payload.failureCategory,
              description: payload.description,
              evidenceNotes: payload.evidenceNotes,
              evidenceUrl: payload.evidenceUrl,
              departmentName: payload.departmentName,
            },
          });
        } catch {
          // Non-blocking
        }
      }

      return ticket;
    },
    [user]
  );

  const moderateAccountabilityTicket = useCallback(
    async (ticketId: string, status: AccountabilityTicketStatus, moderatorNotes: string) => {
      setAccountabilityTicketsState((prev) =>
        prev.map((t) =>
          t.id === ticketId
            ? {
                ...t,
                status,
                moderatorNotes: moderatorNotes.trim() || t.moderatorNotes,
                reviewedBy: user?.fullName || 'Authority Moderator',
                reviewedAt: new Date().toISOString(),
              }
            : t
        )
      );

      if (isSupabaseConfigured && supabase) {
        try {
          await supabase.functions.invoke('escalation-action', {
            body: {
              action: 'MODERATE_ACCOUNTABILITY_TICKET',
              ticketId,
              ticketResolutionStatus: status,
              moderatorNotes,
            },
          });
        } catch {
          // Non-blocking
        }
      }
    },
    [user]
  );

  const reopenComplaintWithEscalation = useCallback(
    async (issueId: number | string, reason: string) => {
      const idStr = String(issueId);
      setDemoIssuesState((prev) =>
        prev.map((i) =>
          String(i.id) === idStr
            ? {
                ...i,
                status: 'REOPENED',
                escalated: true,
                escalationLevel: (i.escalationLevel ?? 0) + 1,
                reopenCount: i.reopenCount + 1,
                updatedAt: new Date().toISOString(),
                history: [
                  ...i.history,
                  {
                    id: Date.now(),
                    fromStatus: i.status,
                    toStatus: 'REOPENED',
                    changedByRole: user?.role || 'CITIZEN',
                    remarks: reason || 'Reopened by citizen after incomplete or overdue action.',
                    createdAt: new Date().toISOString(),
                  },
                ],
              }
            : i
        )
      );

      if (isSupabaseConfigured && supabase) {
        try {
          await supabase.functions.invoke('escalation-action', {
            body: { action: 'REOPEN_ISSUE', linkedIssueId: idStr, description: reason },
          });
        } catch {
          // Non-blocking
        }
      }
    },
    [user]
  );

  const assignOfficerWithSla = useCallback(
    async (payload: {
      issueId: number | string;
      departmentName: string;
      officerName: string;
      officerId?: string;
      slaHours: number;
    }) => {
      const idStr = String(payload.issueId);
      const deadline = new Date(Date.now() + payload.slaHours * 3600_000).toISOString();
      const rec: AuthorityAssignmentRecord = {
        id: `asg-${idStr}-${Date.now()}`,
        issueId: idStr,
        departmentName: payload.departmentName,
        officerId: payload.officerId || 'demo-auth-01',
        officerName: payload.officerName,
        assignedBy: user?.fullName || 'Authority Nodal Officer',
        slaDeadlineAt: deadline,
        assignedAt: new Date().toISOString(),
        isOverdue: payload.slaHours < 0,
        isDemo: false,
      };
      setAssignmentsState((prev) => [rec, ...prev.filter((a) => a.issueId !== idStr)]);
      setDemoIssuesState((prev) =>
        prev.map((i) =>
          String(i.id) === idStr
            ? { ...i, departmentName: payload.departmentName, slaDeadlineAt: deadline, status: i.status === 'REPORTED' ? 'ASSIGNED' : i.status }
            : i
        )
      );

      if (isSupabaseConfigured && supabase) {
        try {
          await supabase.functions.invoke('escalation-action', {
            body: {
              action: 'ASSIGN_OFFICER_SLA',
              linkedIssueId: idStr,
              departmentName: payload.departmentName,
              assignedOfficerId: payload.officerId,
              slaHours: payload.slaHours,
            },
          });
        } catch {
          // Non-blocking
        }
      }
    },
    [user]
  );

  const logFieldInspection = useCallback(
    async (payload: {
      issueId: number | string;
      issueTitle: string;
      locality: string;
      inspectionStatus: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'NO_SHOW_REPORTED';
      findings: string;
      repairProgressPct: number;
      beforePhotoUrl?: string | null;
      afterPhotoUrl?: string | null;
    }) => {
      const idStr = String(payload.issueId);
      const insp: FieldInspectionRecord = {
        id: `insp-${Date.now()}`,
        issueId: idStr,
        issueTitle: payload.issueTitle,
        locality: payload.locality,
        workerId: String(user?.id || 'demo-fw-01'),
        workerName: user?.fullName || 'Lucknow Field Engineer',
        inspectionStatus: payload.inspectionStatus,
        findings: payload.findings,
        repairProgressPct: payload.repairProgressPct,
        beforePhotoUrl: payload.beforePhotoUrl || null,
        afterPhotoUrl: payload.afterPhotoUrl || null,
        inspectedAt: new Date().toISOString(),
        isDemo: false,
      };
      setInspectionsState((prev) => [insp, ...prev]);

      if (isSupabaseConfigured && supabase) {
        try {
          await supabase.functions.invoke('escalation-action', {
            body: {
              action: 'LOG_FIELD_INSPECTION',
              linkedIssueId: idStr,
              inspectionStatus: payload.inspectionStatus,
              inspectionFindings: payload.findings,
              beforePhotoUrl: payload.beforePhotoUrl,
              afterPhotoUrl: payload.afterPhotoUrl,
            },
          });
        } catch {
          // Non-blocking
        }
      }
    },
    [user]
  );

  const getVerificationForIssue = useCallback(
    (issueId: number | string) => {
      const idStr = String(issueId);
      return verifications.find((v) => v.issueId === idStr);
    },
    [verifications]
  );

  const value: CivicIntelligenceContextValue = {
    demoMode,
    setDemoMode,
    demoIssues,
    verifications,
    duplicateMatches,
    trustProfiles,
    authorityProfiles: demoMode ? DEMO_AUTHORITY_PROFILES : [],
    fieldWorkerProfiles: demoMode ? DEMO_FIELD_WORKER_PROFILES : [],
    scoreHistory,
    accountabilityTickets,
    assignments,
    inspections,
    environmentalAlerts,
    overpassRoads,
    roadsLoading,
    roadsStatusLabel,
    refreshOverpassRoads,
    runAndRecordReportGuard,
    reviewVerificationDecision,
    reviewDuplicateMatch,
    awardTrustEvent,
    submitScoreAppeal,
    reviewPenaltyAppeal,
    fileAccountabilityTicket,
    moderateAccountabilityTicket,
    reopenComplaintWithEscalation,
    assignOfficerWithSla,
    logFieldInspection,
    getVerificationForIssue,
    currentUserTrustProfile,
  };

  return <CivicIntelligenceContext.Provider value={value}>{children}</CivicIntelligenceContext.Provider>;
};

export function useCivicIntelligence(): CivicIntelligenceContextValue {
  const ctx = useContext(CivicIntelligenceContext);
  if (!ctx) {
    throw new Error('useCivicIntelligence must be used within CivicIntelligenceProvider');
  }
  return ctx;
}
