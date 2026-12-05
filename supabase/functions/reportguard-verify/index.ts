import { corsHeaders, getAuthenticatedActor, getServiceClient, jsonResponse } from '../_shared/supabase.ts';

interface VerifyPayload {
  issueId: string;
  pHash?: string;
  exifMetadata?: {
    hasExif?: boolean;
    hasGps?: boolean;
    photoLatitude?: number | null;
    photoLongitude?: number | null;
    cameraMake?: string | null;
    cameraModel?: string | null;
    softwareTag?: string | null;
    capturedAt?: string | null;
    fileSizeBytes?: number;
    mimeType?: string;
  };
  aiClassification?: {
    predictedCategory?: string;
    confidence?: number;
    provider?: string;
    isSimulated?: boolean;
  };
  submittedLatitude?: number;
  submittedLongitude?: number;
  submittedCategory?: string;
  humanReviewDecision?: 'APPROVED_VERIFIED' | 'CONFIRMED_DUPLICATE' | 'REJECTED_AFTER_REVIEW';
  reviewerNotes?: string;
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const r = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function hammingDistanceHex(a?: string, b?: string): number {
  if (!a || !b || a.length !== b.length) return 64;
  let dist = 0;
  for (let i = 0; i < a.length; i += 1) {
    const x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    dist += x.toString(2).split('1').length - 1;
  }
  return dist;
}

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

    const body = (await req.json()) as VerifyPayload;
    if (!body.issueId) {
      return jsonResponse({ error: 'issueId is required' }, 400);
    }

    const { data: issue, error: issueErr } = await serviceClient
      .from('civic_issues')
      .select('id, reporter_id, category, status, latitude, longitude, phash, verification_status')
      .eq('id', body.issueId)
      .maybeSingle();

    if (issueErr || !issue) {
      return jsonResponse({ error: 'Issue not found' }, 404);
    }

    // Handle manual human review decisions by Authority / Super Admin only
    if (body.humanReviewDecision) {
      const role = actor.profile?.role;
      if (role !== 'AUTHORITY' && role !== 'MUNICIPAL_AUTHORITY' && role !== 'SUPER_ADMIN') {
        return jsonResponse({ error: 'Only Authority or Super Admin can complete human review.' }, 403);
      }

      const nextVerificationStatus =
        body.humanReviewDecision === 'APPROVED_VERIFIED'
          ? 'VERIFIED'
          : body.humanReviewDecision === 'CONFIRMED_DUPLICATE'
            ? 'POTENTIAL_DUPLICATE'
            : 'REJECTED_AFTER_REVIEW';

      await serviceClient
        .from('complaint_verifications')
        .update({
          verification_status: nextVerificationStatus,
          human_review_status: body.humanReviewDecision,
          reviewed_by: actor.authUser.id,
          reviewed_at: new Date().toISOString(),
          explanation: body.reviewerNotes || `Reviewed by ${actor.profile?.full_name || role}`,
        })
        .eq('issue_id', issue.id);

      await serviceClient
        .from('civic_issues')
        .update({
          verification_status: nextVerificationStatus,
          status:
            body.humanReviewDecision === 'APPROVED_VERIFIED' && issue.status === 'REPORTED'
              ? 'VERIFIED'
              : body.humanReviewDecision === 'REJECTED_AFTER_REVIEW'
                ? 'REJECTED'
                : issue.status,
          verified_at: body.humanReviewDecision === 'APPROVED_VERIFIED' ? new Date().toISOString() : null,
        })
        .eq('id', issue.id);

      return jsonResponse({
        ok: true,
        issueId: issue.id,
        verificationStatus: nextVerificationStatus,
        humanReviewStatus: body.humanReviewDecision,
      });
    }

    // Automated ReportGuard verification pipeline (never auto-declares fake/bans on AI suspicion alone)
    const lat = body.submittedLatitude ?? Number(issue.latitude);
    const lon = body.submittedLongitude ?? Number(issue.longitude);
    const category = body.submittedCategory ?? issue.category;
    const incomingPhash = body.pHash || issue.phash || undefined;

    const { data: candidateIssues } = await serviceClient
      .from('civic_issues')
      .select('id, category, status, latitude, longitude, phash, created_at')
      .neq('id', issue.id)
      .order('created_at', { ascending: false })
      .limit(120);

    let maxDupProb = 0;
    let bestMatchId: string | null = null;
    let bestDistanceM = 999999;
    let bestPhashSimilarity = 0;

    for (const candidate of candidateIssues || []) {
      const distM = haversineMeters(lat, lon, Number(candidate.latitude), Number(candidate.longitude));
      const sameCategory = candidate.category === category;
      const unresolved = !['RESOLVED', 'CLOSED', 'REJECTED'].includes(candidate.status);
      const hamming = hammingDistanceHex(incomingPhash, candidate.phash);
      const phashSim = incomingPhash && candidate.phash ? Math.max(0, Math.round(((64 - hamming) / 64) * 100)) : 0;

      let prob = 0;
      if (distM <= 30 && sameCategory && unresolved) {
        prob = Math.max(prob, 78);
      } else if (distM <= 30 && sameCategory) {
        prob = Math.max(prob, 62);
      } else if (distM <= 80 && sameCategory && unresolved) {
        prob = Math.max(prob, 45);
      }
      if (phashSim >= 90) prob = Math.min(99, Math.max(prob, 88));
      else if (phashSim >= 82) prob = Math.min(95, Math.max(prob, 68));
      if (distM <= 30 && phashSim >= 80) prob = Math.min(99, Math.max(prob, 92));

      if (prob > maxDupProb) {
        maxDupProb = prob;
        bestMatchId = candidate.id;
        bestDistanceM = Math.round(distM);
        bestPhashSimilarity = phashSim;
      }
    }

    const exif = body.exifMetadata || {};
    const manipulationIndicators: string[] = [];
    if (exif.softwareTag && /photoshop|gimp|snapseed|picsart|midjourney|stable diffusion|dall-e/i.test(exif.softwareTag)) {
      manipulationIndicators.push(`Editing/generative software signature in metadata: ${exif.softwareTag}`);
    }

    let gpsConsistency: 'MATCH' | 'MISMATCH' | 'UNAVAILABLE' = 'UNAVAILABLE';
    if (typeof exif.photoLatitude === 'number' && typeof exif.photoLongitude === 'number') {
      const gpsDelta = haversineMeters(lat, lon, exif.photoLatitude, exif.photoLongitude);
      if (gpsDelta <= 300) {
        gpsConsistency = 'MATCH';
      } else {
        gpsConsistency = 'MISMATCH';
        manipulationIndicators.push(`EXIF GPS differs from pinned report location by ${Math.round(gpsDelta)}m (requires human review).`);
      }
    }

    let verificationStatus: 'VERIFIED' | 'PENDING_VERIFICATION' | 'POTENTIAL_DUPLICATE' | 'SUSPICIOUS' = 'PENDING_VERIFICATION';
    let authenticityStatus: 'AUTHENTIC' | 'NEEDS_REVIEW' | 'SUSPICIOUS_METADATA' = 'AUTHENTIC';
    let spamRisk: 'LOW' | 'MEDIUM' | 'HIGH' = 'LOW';
    let confidence = 82;

    if (manipulationIndicators.length > 0) {
      authenticityStatus = 'SUSPICIOUS_METADATA';
      verificationStatus = 'SUSPICIOUS';
      spamRisk = 'MEDIUM';
      confidence = 48;
    } else if (maxDupProb >= 70) {
      verificationStatus = 'POTENTIAL_DUPLICATE';
      spamRisk = 'MEDIUM';
      confidence = 62;
    } else if (gpsConsistency === 'MATCH' && (body.aiClassification?.confidence ?? 0.7) >= 0.72) {
      verificationStatus = 'VERIFIED';
      confidence = 88;
    } else {
      authenticityStatus = exif.hasExif === false ? 'NEEDS_REVIEW' : 'AUTHENTIC';
      verificationStatus = 'PENDING_VERIFICATION';
      confidence = 76;
    }

    const explanationParts = [
      gpsConsistency === 'UNAVAILABLE'
        ? 'Photo EXIF GPS unavailable — not treated as fraud.'
        : gpsConsistency === 'MATCH'
          ? 'Photo EXIF GPS aligns with pinned Lucknow coordinates.'
          : 'Photo EXIF GPS diverges from pinned coordinates — queued for human review.',
      maxDupProb >= 70 && bestMatchId
        ? `Potential duplicate (${maxDupProb}%) near existing complaint (${bestDistanceM}m away, pHash similarity ${bestPhashSimilarity}%).`
        : 'No unresolved duplicate cluster detected within 30m radius.',
      manipulationIndicators.length > 0
        ? `Indicators flagged for human reviewer: ${manipulationIndicators.join(' ')}`
        : 'No automated image editing indicator detected.',
    ];

    await serviceClient.from('complaint_verifications').upsert(
      {
        issue_id: issue.id,
        authenticity_status: authenticityStatus,
        duplicate_probability: maxDupProb,
        gps_consistency: gpsConsistency,
        manipulation_indicators: manipulationIndicators,
        ai_hazard_class: body.aiClassification?.predictedCategory || category,
        ai_confidence: body.aiClassification?.confidence ?? 0.78,
        ai_provider: body.aiClassification?.provider || 'ReportGuard Edge Classifier',
        is_simulated_ai: body.aiClassification?.isSimulated ?? true,
        spam_risk: spamRisk,
        overall_confidence: confidence,
        verification_status: verificationStatus,
        human_review_status: verificationStatus === 'SUSPICIOUS' || verificationStatus === 'POTENTIAL_DUPLICATE' ? 'REQUIRED' : 'NOT_REQUIRED',
        explanation: explanationParts.join(' '),
        exif_summary: exif,
        phash: incomingPhash || null,
      },
      { onConflict: 'issue_id' }
    );

    if (bestMatchId && maxDupProb >= 55) {
      await serviceClient.from('complaint_duplicates').insert({
        primary_issue_id: bestMatchId,
        duplicate_issue_id: issue.id,
        phash_similarity: bestPhashSimilarity,
        gps_distance_meters: bestDistanceM,
        same_category: true,
        duplicate_probability: maxDupProb,
        review_status: 'PENDING_REVIEW',
      });
    }

    await serviceClient
      .from('civic_issues')
      .update({
        phash: incomingPhash || issue.phash,
        verification_status: verificationStatus,
      })
      .eq('id', issue.id);

    return jsonResponse({
      ok: true,
      issueId: issue.id,
      verificationStatus,
      authenticityStatus,
      duplicateProbability: maxDupProb,
      gpsConsistency,
      overallConfidence: confidence,
      matchedIssueId: bestMatchId,
    });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unexpected verification error' }, 500);
  }
});
