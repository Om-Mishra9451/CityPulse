import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CopyCheck, MapPin, XCircle } from 'lucide-react';
import { useCivicIntelligence } from '../context/CivicIntelligenceContext';
import { useAuth } from '../context/AuthContext';

export const DuplicateDetectionPage: React.FC = () => {
  const { user } = useAuth();
  const { duplicateMatches, demoMode, reviewDuplicateMatch } = useCivicIntelligence();
  const [localityFilter, setLocalityFilter] = useState('');
  const [feedback, setFeedback] = useState('');

  const canModerate = user?.role === 'MUNICIPAL_AUTHORITY' || user?.role === 'SUPER_ADMIN';

  const filtered = useMemo(
    () =>
      duplicateMatches.filter((m) =>
        localityFilter ? m.locality.toLowerCase().includes(localityFilter.toLowerCase()) : true
      ),
    [duplicateMatches, localityFilter]
  );

  const avgPhash = useMemo(() => {
    if (filtered.length === 0) return 0;
    return Math.round(filtered.reduce((s, m) => s + m.phashSimilarity, 0) / filtered.length);
  }, [filtered]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2">
            <CopyCheck className="w-7 h-7 text-amber-600" />
            Perceptual Hash (pHash) &amp; 20–30m Duplicate Detection
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Compares 64-bit image pHash similarity, 20–30m GPS overlap, category parity, and unresolved status across Lucknow wards.
          </p>
        </div>
        {demoMode && (
          <span className="px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-950 text-xs font-bold">
            DEMO DATA ({duplicateMatches.length} Duplicate Pairs)
          </span>
        )}
      </div>

      {/* Metrics Strip */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="card-surface p-4">
          <div className="text-xs text-slate-500">Detected Duplicate Clusters</div>
          <div className="text-2xl font-extrabold text-slate-900">{filtered.length}</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-xs text-slate-500">Avg. 64-bit pHash Similarity</div>
          <div className="text-2xl font-extrabold text-amber-700">{avgPhash}%</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-xs text-slate-500">Within 30m Radius (Unresolved)</div>
          <div className="text-2xl font-extrabold text-rose-700">
            {filtered.filter((m) => m.gpsDistanceMeters <= 30 && m.isPrimaryUnresolved).length}
          </div>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
          {feedback}
        </div>
      )}

      <div className="card-surface p-4 flex items-center gap-3">
        <input
          value={localityFilter}
          onChange={(e) => setLocalityFilter(e.target.value)}
          placeholder="Filter by Lucknow locality (Hazratganj, Gomti Nagar, Charbagh...)"
          className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm"
        />
      </div>

      <div className="space-y-4">
        {filtered.map((dup) => (
          <div key={dup.id} className="card-surface p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
                  {dup.duplicateProbability}% Duplicate Probability
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800 font-semibold">
                  pHash: {dup.phashSimilarity}%
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 font-semibold inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {dup.gpsDistanceMeters}m apart
                </span>
                {dup.isPrimaryUnresolved && (
                  <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-semibold border border-rose-200">
                    Primary Issue Unresolved
                  </span>
                )}
              </div>
              <span className="text-xs font-bold text-slate-700">{dup.reviewStatus}</span>
            </div>

            <div className="grid md:grid-cols-2 gap-3 text-xs">
              <Link
                to={`/issues/${dup.primaryIssueId}`}
                className="p-3 rounded-xl border border-teal-200 bg-teal-50/40 hover:border-teal-400"
              >
                <div className="text-[11px] font-bold text-teal-800 uppercase">Primary Complaint #{dup.primaryIssueId}</div>
                <div className="font-bold text-slate-900 mt-0.5">{dup.primaryIssueTitle}</div>
                <div className="text-slate-500 mt-1">
                  {dup.locality} · Status: {dup.primaryStatus}
                </div>
              </Link>

              <Link
                to={`/issues/${dup.duplicateIssueId}`}
                className="p-3 rounded-xl border border-amber-200 bg-amber-50/40 hover:border-amber-400"
              >
                <div className="text-[11px] font-bold text-amber-800 uppercase">Flagged Duplicate #{dup.duplicateIssueId}</div>
                <div className="font-bold text-slate-900 mt-0.5">{dup.duplicateIssueTitle}</div>
                <div className="text-slate-500 mt-1">
                  Same Category ({dup.category}): {dup.sameCategory ? 'Yes' : 'No'}
                </div>
              </Link>
            </div>

            {canModerate && dup.reviewStatus === 'PENDING_REVIEW' && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    reviewDuplicateMatch(dup.id, 'CONFIRMED_DUPLICATE');
                    setFeedback(`Confirmed duplicate cluster #${dup.duplicateIssueId} -> #${dup.primaryIssueId}.`);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 inline-flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Confirm Duplicate &amp; Link
                </button>
                <button
                  type="button"
                  onClick={() => {
                    reviewDuplicateMatch(dup.id, 'NOT_DUPLICATE');
                    setFeedback(`Marked #${dup.duplicateIssueId} as a distinct physical incident.`);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Mark Distinct Incident
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
