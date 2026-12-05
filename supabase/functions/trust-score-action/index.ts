import {
  computeTrustLevel,
  corsHeaders,
  getAuthenticatedActor,
  getServiceClient,
  jsonResponse,
} from '../_shared/supabase.ts';

interface TrustScoreActionPayload {
  action: 'AWARD_EVENT' | 'SUBMIT_APPEAL' | 'REVIEW_APPEAL' | 'REVERSE_PENALTY';
  targetUserId?: string;
  issueId?: string;
  eventType?:
    | 'VERIFIED_COMPLAINT'
    | 'INDEPENDENT_CONFIRMATION'
    | 'CONFIRMED_FALSE_COMPLAINT'
    | 'CONFIRMED_INTENTIONAL_SPAM'
    | 'CONFIRMED_DUPLICATE_SPAM';
  reason?: string;
  humanConfirmed?: boolean;
  appealText?: string;
  historyEntryId?: string;
  reviewDecision?: 'APPROVED_REVERSAL' | 'REJECTED';
}

const SCORE_DELTA_BY_EVENT: Record<NonNullable<TrustScoreActionPayload['eventType']>, number> = {
  VERIFIED_COMPLAINT: 5,
  INDEPENDENT_CONFIRMATION: 2,
  CONFIRMED_FALSE_COMPLAINT: -10,
  CONFIRMED_INTENTIONAL_SPAM: -15,
  CONFIRMED_DUPLICATE_SPAM: -10,
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const serviceClient = getServiceClient();
    const actor = await getAuthenticatedActor(req, serviceClient);
    if (!actor) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }

    const body = (await req.json()) as TrustScoreActionPayload;
    const role = actor.profile?.role;

    if (body.action === 'SUBMIT_APPEAL') {
      if (!body.historyEntryId || !body.appealText?.trim()) {
        return jsonResponse({ error: 'historyEntryId and appealText are required.' }, 400);
      }
      const { data: entry, error: entryErr } = await serviceClient
        .from('civic_score_history')
        .select('id, user_id, delta')
        .eq('id', body.historyEntryId)
        .maybeSingle();

      if (entryErr || !entry) {
        return jsonResponse({ error: 'Score history entry not found.' }, 404);
      }
      if (entry.user_id !== actor.authUser.id && role !== 'SUPER_ADMIN') {
        return jsonResponse({ error: 'You may only appeal penalties on your own profile.' }, 403);
      }
      if (entry.delta >= 0) {
        return jsonResponse({ error: 'Only negative score penalties can be appealed.' }, 400);
      }

      await serviceClient
        .from('civic_score_history')
        .update({
          appeal_status: 'PENDING_APPEAL',
          appeal_notes: body.appealText.trim(),
        })
        .eq('id', entry.id);

      return jsonResponse({ ok: true, historyEntryId: entry.id, appealStatus: 'PENDING_APPEAL' });
    }

    if (role !== 'AUTHORITY' && role !== 'MUNICIPAL_AUTHORITY' && role !== 'SUPER_ADMIN') {
      return jsonResponse({ error: 'Authority or Super Admin privileges required for trust score governance.' }, 403);
    }

    if (body.action === 'REVERSE_PENALTY' || body.action === 'REVIEW_APPEAL') {
      if (!body.historyEntryId) {
        return jsonResponse({ error: 'historyEntryId is required.' }, 400);
      }
      const { data: penalty } = await serviceClient
        .from('civic_score_history')
        .select('id, user_id, delta, reason, appeal_status')
        .eq('id', body.historyEntryId)
        .maybeSingle();

      if (!penalty) {
        return jsonResponse({ error: 'Penalty entry not found.' }, 404);
      }

      if (body.reviewDecision === 'REJECTED') {
        await serviceClient
          .from('civic_score_history')
          .update({ appeal_status: 'REJECTED' })
          .eq('id', penalty.id);
        return jsonResponse({ ok: true, appealStatus: 'REJECTED' });
      }

      if (penalty.appeal_status === 'REVERSED') {
        return jsonResponse({ error: 'Penalty already reversed.' }, 400);
      }

      const { data: targetProfile } = await serviceClient
        .from('profiles')
        .select('id, civic_trust_score, confirmed_abuse_count')
        .eq('id', penalty.user_id)
        .single();

      const reversalDelta = Math.abs(penalty.delta);
      const nextScore = Math.max(0, Math.min(100, (targetProfile?.civic_trust_score ?? 50) + reversalDelta));
      const nextLevel = computeTrustLevel(nextScore);

      await serviceClient
        .from('civic_score_history')
        .update({ appeal_status: 'REVERSED' })
        .eq('id', penalty.id);

      await serviceClient
        .from('profiles')
        .update({
          civic_trust_score: nextScore,
          trust_level: nextLevel,
          restricted_until: nextScore >= 20 ? null : undefined,
        })
        .eq('id', penalty.user_id);

      await serviceClient.from('civic_score_history').insert({
        user_id: penalty.user_id,
        delta: reversalDelta,
        score_after: nextScore,
        event_type: 'PENALTY_REVERSAL',
        reason: body.reason || `Penalty reversed after admin review of "${penalty.reason}"`,
        human_confirmed: true,
        reviewed_by: actor.authUser.id,
        appeal_status: 'NONE',
      });

      return jsonResponse({ ok: true, newScore: nextScore, newLevel: nextLevel });
    }

    if (body.action === 'AWARD_EVENT') {
      if (!body.targetUserId || !body.eventType) {
        return jsonResponse({ error: 'targetUserId and eventType are required.' }, 400);
      }

      const delta = SCORE_DELTA_BY_EVENT[body.eventType];
      // Enforce core safeguard: penalties require confirmed human review evidence
      if (delta < 0 && !body.humanConfirmed) {
        return jsonResponse(
          { error: 'AI suspicion alone cannot penalize a citizen. humanConfirmed=true after review is required.' },
          400
        );
      }

      const { data: targetProfile, error: profErr } = await serviceClient
        .from('profiles')
        .select('id, civic_trust_score, verified_complaints_count, confirmed_abuse_count')
        .eq('id', body.targetUserId)
        .maybeSingle();

      if (profErr || !targetProfile) {
        return jsonResponse({ error: 'Target citizen profile not found.' }, 404);
      }

      const nextScore = Math.max(0, Math.min(100, (targetProfile.civic_trust_score ?? 50) + delta));
      const nextLevel = computeTrustLevel(nextScore);
      const nextAbuseCount = delta < 0 ? (targetProfile.confirmed_abuse_count ?? 0) + 1 : targetProfile.confirmed_abuse_count ?? 0;
      const nextVerifiedCount =
        body.eventType === 'VERIFIED_COMPLAINT'
          ? (targetProfile.verified_complaints_count ?? 0) + 1
          : targetProfile.verified_complaints_count ?? 0;

      // Temporary submission restriction only after repeated confirmed abuse (>= 2)
      const restrictedUntil =
        nextAbuseCount >= 2 || nextScore < 20
          ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
          : null;

      await serviceClient
        .from('profiles')
        .update({
          civic_trust_score: nextScore,
          trust_level: nextLevel,
          verified_complaints_count: nextVerifiedCount,
          confirmed_abuse_count: nextAbuseCount,
          restricted_until: restrictedUntil,
        })
        .eq('id', body.targetUserId);

      await serviceClient.from('civic_score_history').insert({
        user_id: body.targetUserId,
        issue_id: body.issueId || null,
        delta,
        score_after: nextScore,
        event_type: body.eventType,
        reason: body.reason || `Trust score updated via ${body.eventType}`,
        human_confirmed: Boolean(body.humanConfirmed ?? delta > 0),
        reviewed_by: actor.authUser.id,
        appeal_status: 'NONE',
      });

      return jsonResponse({
        ok: true,
        userId: body.targetUserId,
        delta,
        newScore: nextScore,
        newLevel: nextLevel,
        restrictedUntil,
      });
    }

    return jsonResponse({ error: 'Unsupported action' }, 400);
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unexpected trust score error' }, 500);
  }
});
