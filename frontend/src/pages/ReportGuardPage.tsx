import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CopyCheck, Eye, ShieldAlert, ShieldCheck, Sparkles, XCircle } from 'lucide-react';
import { useCivicIntelligence } from '../context/CivicIntelligenceContext';
import { useAuth } from '../context/AuthContext';
import { ReportGuardStatus } from '../types/civicIntelligence';

const STATUS_BADGE: Record<ReportGuardStatus, string> = {
  Verified: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Pending verification': 'bg-yellow-50 text-yellow-800 border-yellow-200',
  'Potential duplicate': 'bg-amber-50 text-amber-800 border-amber-200',
  Suspicious: 'bg-rose-50 text-rose-800 border-rose-200',
  'Rejected after review': 'bg-slate-200 text-slate-800 border-slate-300',
};

export const ReportGuardPage: React.FC = () => {
  const { user } = useAuth();
  const { demoMode, setDemoMode, verifications, reviewVerificationDecision } = useCivicIntelligence();
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState('');

  const canModerate = user?.role === 'MUNICIPAL_AUTHORITY' || user?.role === 'SUPER_ADMIN';

  const counts = useMemo(
    () => ({
      total: verifications.length,
      verified: verifications.filter((v) => v.verificationStatus === 'Verified').length,
      duplicates: verifications.filter((v) => v.verificationStatus === 'Potential duplicate').length,
      suspicious: verifications.filter((v) => v.verificationStatus === 'Suspicious').length,
      pending: verifications.filter((v) => v.verificationStatus === 'Pending verification').length,
    }),
    [verifications]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return verifications.filter((v) => {
      if (statusFilter && v.verificationStatus !== statusFilter) return false;
      if (q) {
        return (
          v.issueTitle.toLowerCase().includes(q) ||
          v.locality.toLowerCase().includes(q) ||
          v.reporterName.toLowerCase().includes(q) ||
          v.issueId.includes(q)
        );
      }
      return true;
    });
  }, [verifications, statusFilter, search]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-7 h-7 text-indigo-600" />
            AI ReportGuard — Complaint Verification Console
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Automated EXIF authenticity checks, 64-bit pHash &amp; 30m duplicate detection, GPS consistency verification, and human-in-the-loop review.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDemoMode(!demoMode)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border ${
              demoMode ? 'bg-amber-100 text-amber-950 border-amber-300' : 'bg-white text-slate-700 border-slate-300'
            }`}
          >
            {demoMode ? 'DEMO DATA: ON' : 'DEMO DATA: OFF'}
          </button>
          <Link
            to="/duplicates"
            className="px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100 inline-flex items-center gap-1.5"
          >
            <CopyCheck className="w-4 h-4" />
            Duplicate Matrix ({counts.duplicates})
          </Link>
        </div>
      </div>

      {/* Safeguard Banner */}
      <div className="p-4 rounded-2xl border border-indigo-200 bg-indigo-50/60 text-xs text-indigo-950 flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong>Safeguard Policy:</strong> AI suspicion or missing photo EXIF GPS never automatically rejects a complaint or penalizes a citizen&apos;s Civic Trust Score. Human review is mandatory before rejection.
        </span>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="card-surface p-4">
          <div className="text-xs text-slate-500">Inspected Complaints</div>
          <div className="text-2xl font-extrabold text-slate-900">{counts.total}</div>
        </div>
        <div className="card-surface p-4 border-emerald-200">
          <div className="text-xs text-emerald-700 font-semibold">Verified</div>
          <div className="text-2xl font-extrabold text-emerald-700">{counts.verified}</div>
        </div>
        <div className="card-surface p-4 border-amber-200">
          <div className="text-xs text-amber-700 font-semibold">Potential Duplicate</div>
          <div className="text-2xl font-extrabold text-amber-700">{counts.duplicates}</div>
        </div>
        <div className="card-surface p-4 border-rose-200">
          <div className="text-xs text-rose-700 font-semibold">Suspicious (Review Queue)</div>
          <div className="text-2xl font-extrabold text-rose-700">{counts.suspicious}</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-xs text-yellow-700 font-semibold">Pending Verification</div>
          <div className="text-2xl font-extrabold text-yellow-700">{counts.pending}</div>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
          {feedback}
        </div>
      )}

      {/* Filters */}
      <div className="card-surface p-4 flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search Lucknow locality, issue ID, or reporter..."
          className="flex-1 min-w-[220px] px-3 py-2 rounded-xl border border-slate-300 text-sm"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
        >
          <option value="">All ReportGuard Statuses</option>
          <option value="Verified">Verified</option>
          <option value="Pending verification">Pending verification</option>
          <option value="Potential duplicate">Potential duplicate</option>
          <option value="Suspicious">Suspicious</option>
          <option value="Rejected after review">Rejected after review</option>
        </select>
      </div>

      {/* Verification Cards */}
      <div className="space-y-4">
        {filtered.map((item) => (
          <div key={item.id} className="card-surface p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/issues/${item.issueId}`}
                    className="text-xs font-mono font-bold text-blue-700 hover:underline"
                  >
                    #{item.issueId}
                  </Link>
                  {item.isDemo && (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                      DEMO DATA
                    </span>
                  )}
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${STATUS_BADGE[item.verificationStatus]}`}>
                    {item.verificationStatus}
                  </span>
                  <span className="text-xs text-slate-500">
                    {item.locality} · Reporter: <strong>{item.reporterName}</strong>
                  </span>
                </div>
                <Link to={`/issues/${item.issueId}`} className="text-base font-bold text-slate-900 hover:text-indigo-700 block">
                  {item.issueTitle}
                </Link>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-400">Overall Confidence</div>
                <div className="text-xl font-extrabold text-indigo-700">{item.overallConfidence}/100</div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-400 block text-[11px]">Authenticity</span>
                <strong>{item.authenticityStatus}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-400 block text-[11px]">Duplicate Prob.</span>
                <strong>{item.duplicateProbability}%</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-400 block text-[11px]">GPS Consistency</span>
                <strong>{item.gpsConsistency}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-400 block text-[11px]">AI Classification</span>
                <strong className="flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-indigo-600 shrink-0" />
                  <span className="truncate">{item.hazardClassification}</span>
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-400 block text-[11px]">Spam Risk</span>
                <strong>{item.spamRisk}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-400 block text-[11px]">Human Review</span>
                <strong>{item.humanReviewStatus}</strong>
              </div>
            </div>

            <div className="text-xs text-slate-700 bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-1">
              <div>
                <strong>Verification Explanation:</strong> {item.explanation}
              </div>
              {item.manipulationIndicators.length > 0 && (
                <div className="text-rose-700 font-medium flex items-start gap-1.5">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{item.manipulationIndicators.join(' ')}</span>
                </div>
              )}
              {item.pHash && (
                <div className="text-[11px] font-mono text-slate-500">
                  64-bit pHash: {item.pHash} · EXIF Software: {item.exif?.softwareTag || 'None'}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Link
                to={`/issues/${item.issueId}`}
                className="text-xs font-semibold text-indigo-700 hover:underline inline-flex items-center gap-1"
              >
                <Eye className="w-3.5 h-3.5" />
                Inspect Full Complaint Timeline
              </Link>
              {canModerate ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await reviewVerificationDecision(item.issueId, 'APPROVED_VERIFIED', 'Verified genuine after human check.');
                      setFeedback(`Complaint #${item.issueId} marked Verified after review.`);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve Genuine
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await reviewVerificationDecision(item.issueId, 'CONFIRMED_DUPLICATE', 'Confirmed duplicate after human comparison.');
                      setFeedback(`Complaint #${item.issueId} marked Confirmed Duplicate.`);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
                  >
                    Confirm Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await reviewVerificationDecision(item.issueId, 'REJECTED_AFTER_REVIEW', 'Rejected after human verification review.');
                      setFeedback(`Complaint #${item.issueId} rejected after human review.`);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 inline-flex items-center gap-1"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject After Review
                  </button>
                </div>
              ) : (
                <span className="text-[11px] text-slate-500 italic">
                  Sign in as Municipal Authority / Super Admin to resolve human review queue.
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
