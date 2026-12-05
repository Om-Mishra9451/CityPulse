import {
  CivicScoreHistoryEntry,
  CivicTrustProfile,
  TrustEventType,
  TrustLevel,
} from '../types/civicIntelligence';

export const TRUST_SCORE_RULES: Record<
  Exclude<TrustEventType, 'INITIAL_BASELINE' | 'PENALTY_REVERSAL'>,
  { delta: number; label: string; requiresHumanConfirmation: boolean }
> = {
  VERIFIED_COMPLAINT: {
    delta: 5,
    label: 'Genuine complaint verified (+5)',
    requiresHumanConfirmation: false,
  },
  INDEPENDENT_CONFIRMATION: {
    delta: 2,
    label: 'Independent citizen confirmation (+2)',
    requiresHumanConfirmation: false,
  },
  CONFIRMED_FALSE_COMPLAINT: {
    delta: -10,
    label: 'False complaint confirmed after human review (-10)',
    requiresHumanConfirmation: true,
  },
  CONFIRMED_INTENTIONAL_SPAM: {
    delta: -15,
    label: 'Confirmed intentional spam (-15)',
    requiresHumanConfirmation: true,
  },
  CONFIRMED_DUPLICATE_SPAM: {
    delta: -10,
    label: 'Confirmed duplicate spam (-10)',
    requiresHumanConfirmation: true,
  },
};

export function getTrustLevelFromScore(score: number): TrustLevel {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  if (clamped >= 80) return 'Trusted Contributor';
  if (clamped >= 50) return 'Regular Contributor';
  if (clamped >= 20) return 'Needs Verification';
  return 'Restricted Account';
}

export function isUserRestricted(profile: CivicTrustProfile, now = new Date()): boolean {
  if (profile.civicTrustScore < 20) return true;
  if (!profile.restrictedUntil) return false;
  return new Date(profile.restrictedUntil).getTime() > now.getTime();
}

export interface ApplyTrustEventInput {
  profile: CivicTrustProfile;
  eventType: Exclude<TrustEventType, 'INITIAL_BASELINE' | 'PENALTY_REVERSAL'>;
  reason: string;
  humanConfirmed: boolean;
  issueId?: string;
  issueTitle?: string;
  reviewedBy?: string;
}

export function applyTrustScoreEvent(input: ApplyTrustEventInput): {
  updatedProfile: CivicTrustProfile;
  historyEntry: CivicScoreHistoryEntry;
} {
  const rule = TRUST_SCORE_RULES[input.eventType];

  // Hard safeguard: AI suspicion alone must NEVER reduce someone's score or restrict/ban them
  if (rule.requiresHumanConfirmation && !input.humanConfirmed) {
    throw new Error(
      'Penalties require confirmed human review evidence. AI suspicion alone cannot reduce Civic Trust Score.'
    );
  }

  const nextScore = Math.max(0, Math.min(100, input.profile.civicTrustScore + rule.delta));
  const nextLevel = getTrustLevelFromScore(nextScore);
  const nextAbuseCount =
    rule.delta < 0 ? input.profile.confirmedAbuseCount + 1 : input.profile.confirmedAbuseCount;
  const nextVerifiedCount =
    input.eventType === 'VERIFIED_COMPLAINT'
      ? input.profile.verifiedComplaintsCount + 1
      : input.profile.verifiedComplaintsCount;

  // Temporary 7-day restriction only after repeated confirmed abuse (>= 2) or score dropping below 20
  const restrictedUntil =
    nextAbuseCount >= 2 || nextScore < 20
      ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      : input.profile.restrictedUntil;

  const updatedProfile: CivicTrustProfile = {
    ...input.profile,
    civicTrustScore: nextScore,
    trustLevel: nextLevel,
    verifiedComplaintsCount: nextVerifiedCount,
    confirmedAbuseCount: nextAbuseCount,
    requiresAdditionalVerification: nextScore < 50,
    restrictedUntil,
  };

  const historyEntry: CivicScoreHistoryEntry = {
    id: `csh-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    userId: input.profile.userId,
    userName: input.profile.fullName,
    issueId: input.issueId ?? null,
    issueTitle: input.issueTitle ?? null,
    delta: rule.delta,
    scoreAfter: nextScore,
    eventType: input.eventType,
    reason: input.reason || rule.label,
    humanConfirmed: input.humanConfirmed,
    reviewedBy: input.reviewedBy ?? null,
    appealStatus: 'NONE',
    createdAt: new Date().toISOString(),
    isDemo: input.profile.isDemo,
  };

  return { updatedProfile, historyEntry };
}

export function reversePenaltyEntry(
  profile: CivicTrustProfile,
  penaltyEntry: CivicScoreHistoryEntry,
  reviewedBy: string,
  adminNotes: string
): {
  updatedProfile: CivicTrustProfile;
  updatedPenaltyEntry: CivicScoreHistoryEntry;
  reversalEntry: CivicScoreHistoryEntry;
} {
  if (penaltyEntry.delta >= 0 || penaltyEntry.appealStatus === 'REVERSED') {
    throw new Error('Only active negative penalties can be reversed.');
  }

  const restoreDelta = Math.abs(penaltyEntry.delta);
  const nextScore = Math.max(0, Math.min(100, profile.civicTrustScore + restoreDelta));
  const nextLevel = getTrustLevelFromScore(nextScore);
  const nextAbuseCount = Math.max(0, profile.confirmedAbuseCount - 1);

  const updatedProfile: CivicTrustProfile = {
    ...profile,
    civicTrustScore: nextScore,
    trustLevel: nextLevel,
    confirmedAbuseCount: nextAbuseCount,
    requiresAdditionalVerification: nextScore < 50,
    restrictedUntil: nextScore >= 20 && nextAbuseCount < 2 ? null : profile.restrictedUntil,
  };

  const updatedPenaltyEntry: CivicScoreHistoryEntry = {
    ...penaltyEntry,
    appealStatus: 'REVERSED',
    reviewedBy,
  };

  const reversalEntry: CivicScoreHistoryEntry = {
    id: `csh-rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId: profile.userId,
    userName: profile.fullName,
    issueId: penaltyEntry.issueId,
    issueTitle: penaltyEntry.issueTitle,
    delta: restoreDelta,
    scoreAfter: nextScore,
    eventType: 'PENALTY_REVERSAL',
    reason: adminNotes || `Penalty reversed after admin review (${penaltyEntry.reason})`,
    humanConfirmed: true,
    reviewedBy,
    appealStatus: 'NONE',
    createdAt: new Date().toISOString(),
    isDemo: profile.isDemo,
  };

  return { updatedProfile, updatedPenaltyEntry, reversalEntry };
}
