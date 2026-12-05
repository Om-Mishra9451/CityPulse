import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Award, CheckCircle2, MapPin, PlusCircle, ShieldAlert, ThumbsUp } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCivicIntelligence } from '../context/CivicIntelligenceContext';
import { apiClient } from '../services/apiClient';
import { CivicIssue } from '../types/citypulse';
import { CategoryPill, DemoBadge, PriorityBadge, StatusBadge } from '../components/Badges';

export const CitizenDashboard: React.FC = () => {
  const { user } = useAuth();
  const { currentUserTrustProfile, accountabilityTickets } = useCivicIntelligence();
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const data = await apiClient.listIssues();
      setIssues(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const awaitingVerification = issues.filter((i) => i.status === 'CITIZEN_VERIFICATION');
  const nearbyOpen = issues.filter((i) => i.status !== 'RESOLVED').slice(0, 6);

  const handleSupport = async (id: number) => {
    await apiClient.supportIssue(id);
    load();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Welcome, {user?.fullName || 'Citizen'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Active Ward: {user?.zoneName || 'Gurugram Pilot Zone'} · Help prioritize and verify repairs near you.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/map"
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 hover:bg-slate-50 flex items-center gap-1.5"
          >
            <MapPin className="w-4 h-4 text-civic-600" />
            Nearby Map
          </Link>
          <Link
            to="/report"
            className="px-4 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 flex items-center gap-1.5 shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            Report Problem
          </Link>
        </div>
      </div>

      {/* Civic Trust Score Summary Strip */}
      {currentUserTrustProfile && (
        <div className="card-surface p-4 flex flex-wrap items-center justify-between gap-4 border-indigo-200 bg-indigo-50/40">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-extrabold text-lg">
              {currentUserTrustProfile.civicTrustScore}
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-indigo-600" />
                Civic Trust Score: {currentUserTrustProfile.civicTrustScore}/100 ({currentUserTrustProfile.trustLevel})
              </div>
              <p className="text-xs text-slate-600">
                Verified complaints: {currentUserTrustProfile.verifiedComplaintsCount} · Active accountability tickets:{' '}
                {accountabilityTickets.filter((t) => t.status !== 'RESOLVED').length}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/trust-score"
              className="px-3 py-1.5 rounded-lg bg-white border border-indigo-200 text-indigo-700 text-xs font-semibold hover:bg-indigo-50"
            >
              Trust Profile &amp; Leaderboard
            </Link>
            <Link
              to="/accountability"
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center gap-1"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Accountability &amp; Escalation
            </Link>
          </div>
        </div>
      )}

      {/* Pending Citizen Verifications */}
      {awaitingVerification.length > 0 && (
        <div className="card-surface p-5 border-teal-300 bg-teal-50/40 space-y-3">
          <div className="flex items-center gap-2 text-teal-900 font-bold text-sm">
            <CheckCircle2 className="w-4 h-4 text-teal-600" />
            Action Needed: {awaitingVerification.length} issue(s) awaiting Citizen Verification
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            {awaitingVerification.map((issue) => (
              <Link
                key={issue.id}
                to={`/issues/${issue.id}`}
                className="bg-white rounded-xl p-4 border border-teal-200 hover:border-teal-400 transition-colors flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-mono font-semibold text-teal-700">{issue.trackingCode}</div>
                  <div className="text-sm font-bold text-slate-900">{issue.title}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{issue.addressText}</div>
                </div>
                <span className="shrink-0 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold">
                  Verify Fix →
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Nearby High-Priority Issues */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Active Issues Across Gurugram</h2>
          <Link to="/my-reports" className="text-sm font-semibold text-teal-700 hover:underline">
            View My Reports →
          </Link>
        </div>

        {loading ? (
          <div className="text-sm text-slate-500 py-8">Loading civic feed...</div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {nearbyOpen.map((issue) => (
              <div key={issue.id} className="card-surface p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-semibold text-slate-500">{issue.trackingCode}</span>
                    <div className="flex items-center gap-1.5">
                      <DemoBadge isDemo={issue.isDemoData} />
                      <PriorityBadge level={issue.priorityLevel} score={issue.priorityScore} />
                    </div>
                  </div>
                  <Link to={`/issues/${issue.id}`} className="block text-base font-bold text-slate-900 hover:text-teal-700">
                    {issue.title}
                  </Link>
                  <p className="text-xs text-slate-600 line-clamp-2">{issue.description}</p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <CategoryPill category={issue.category} />
                    <StatusBadge status={issue.status} />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span className="truncate max-w-[165px]" title={issue.addressText}>
                    <AlertCircle className="w-3.5 h-3.5 inline mr-1 text-slate-400" />
                    {issue.zoneName || 'Gurugram'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSupport(issue.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 hover:text-teal-700 font-semibold text-slate-700 transition-colors"
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    Support ({issue.supportCount})
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
