import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, FileText, LogIn, MapPin, PlusCircle, RotateCcw, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCivicIntelligence } from '../context/CivicIntelligenceContext';
import { isIssueOverdue } from '../services/accountabilityService';
import { apiClient } from '../services/apiClient';
import { isSupabaseConfigured } from '../services/supabaseClient';
import { CivicIssue, IssueStatus, PotholeRecord, STATUS_LABELS } from '../types/citypulse';
import { CategoryPill, DemoBadge, PriorityBadge, StatusBadge } from '../components/Badges';

export const MyReportsPage: React.FC = () => {
  const { user } = useAuth();
  const {
    demoMode,
    demoIssues,
    assignments,
    getVerificationForIssue,
    reopenComplaintWithEscalation,
    fileAccountabilityTicket,
  } = useCivicIntelligence();
  const [reports, setReports] = useState<CivicIssue[]>([]);
  const [myPotholes, setMyPotholes] = useState<PotholeRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState('');

  useEffect(() => {
    setLoading(true);
    Promise.all([apiClient.listMyReports(), apiClient.listMyPotholes()])
      .then(([issues, potholes]) => {
        setReports(issues);
        setMyPotholes(potholes);
      })
      .finally(() => setLoading(false));
  }, [user?.id]);

  const combinedReports = React.useMemo(() => {
    if (!demoMode) return reports;
    const seen = new Set(reports.map((r) => r.id));
    return [...reports, ...demoIssues.slice(0, 6).filter((d) => !seen.has(d.id))];
  }, [reports, demoIssues, demoMode]);

  const filteredIssues = combinedReports.filter((r) => !statusFilter || r.status === statusFilter);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <FileText className="w-6 h-6 text-teal-600" />
            My Road &amp; Pothole Complaints
          </h1>
          <p className="text-sm text-slate-600">
            Track status updates, verify completed repairs, or monitor your submitted Lucknow pothole complaints.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="">All Civic Issue Statuses</option>
            {(Object.keys(STATUS_LABELS) as IssueStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          <Link
            to="/potholes"
            className="px-4 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 text-sm font-semibold hover:bg-blue-100 flex items-center gap-1.5"
          >
            <MapPin className="w-4 h-4" />
            Pothole Map
          </Link>
          <Link
            to="/report"
            className="px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 flex items-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            New Report
          </Link>
        </div>
      </div>

      {isSupabaseConfigured && !user ? (
        <div className="card-surface p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-800">
            Sign in to view your submitted complaints and real-time repair progress.
          </p>
          <Link
            to="/auth"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            <LogIn className="w-4 h-4" />
            Sign In / Register
          </Link>
        </div>
      ) : loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">Loading your submitted complaints...</div>
      ) : (
        <div className="space-y-6">
          {/* Pothole Complaints Section */}
          <div className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">
              My Pothole Map Complaints ({myPotholes.length})
            </h2>
            {myPotholes.length === 0 ? (
              <div className="card-surface p-6 text-sm text-slate-500">
                No pothole complaints submitted yet from your account.
              </div>
            ) : (
              myPotholes.map((p) => (
                <Link
                  key={p.id}
                  to="/potholes"
                  className="card-surface p-5 flex flex-wrap items-center justify-between gap-4 hover:border-blue-400 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono font-bold text-blue-700">
                        {p.complaintCode || `#${p.id}`}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                        {p.severity}
                      </span>
                    </div>
                    <div className="text-base font-bold text-slate-900">{p.title}</div>
                    <div className="text-xs text-slate-500">
                      {p.roadName}, {p.locality} • Submitted {new Date(p.reportedAt).toLocaleDateString('en-IN')}
                    </div>
                    {p.adminRemarks && (
                      <div className="text-xs text-blue-700 font-medium">Admin Note: {p.adminRemarks}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    {p.imageUrl && (
                      <img src={p.imageUrl} alt={p.title} className="w-14 h-10 object-cover rounded-lg border border-slate-200" />
                    )}
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200">
                      {p.status}
                    </span>
                  </div>
                </Link>
              ))
            )}
          </div>

          {/* General Civic & Hazard Reports Section */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                My Civic &amp; Road Hazard Reports ({filteredIssues.length})
              </h2>
              {actionMsg && <span className="text-xs font-semibold text-emerald-700">{actionMsg}</span>}
            </div>
            {filteredIssues.length === 0 ? (
              <div className="card-surface p-6 text-sm text-slate-500">
                No civic hazard reports found in this filter.
              </div>
            ) : (
              filteredIssues.map((issue) => {
                const rg = getVerificationForIssue(issue.id);
                const asg = assignments.find((a) => a.issueId === String(issue.id));
                const overdue = isIssueOverdue(issue, asg);
                return (
                  <div
                    key={issue.id}
                    className="card-surface p-5 flex flex-wrap items-center justify-between gap-4 hover:border-teal-400 transition-colors"
                  >
                    <Link to={`/issues/${issue.id}`} className="space-y-1.5 flex-1 min-w-[240px]">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono font-semibold text-teal-700">{issue.trackingCode}</span>
                        <DemoBadge isDemo={issue.isDemoData} />
                        <CategoryPill category={issue.category} />
                        {rg && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                            ReportGuard: {rg.verificationStatus} ({rg.overallConfidence}%)
                          </span>
                        )}
                        {overdue && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200 inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            OVERDUE SLA
                          </span>
                        )}
                      </div>
                      <div className="text-base font-bold text-slate-900">{issue.title}</div>
                      <div className="text-xs text-slate-500">{issue.addressText}</div>
                    </Link>
                    <div className="flex flex-wrap items-center gap-2">
                      <PriorityBadge level={issue.priorityLevel} score={issue.priorityScore} />
                      <StatusBadge status={issue.status} />
                      {(overdue || issue.status === 'RESOLVED') && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              await reopenComplaintWithEscalation(issue.id, 'Citizen reopened from My Complaints.');
                              setActionMsg(`Reopened ${issue.trackingCode} & notified authority.`);
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100 inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Reopen
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const ticket = await fileAccountabilityTicket({
                                linkedIssueId: String(issue.id),
                                linkedIssueTitle: issue.title,
                                failureCategory: overdue ? 'NO_ACTION_TAKEN' : 'FALSE_RESOLUTION_MARKED',
                                description: `Escalated ${issue.trackingCode} for supervisory audit.`,
                                evidenceNotes: 'Linked directly from citizen complaint timeline.',
                                departmentName: issue.departmentName || 'Lucknow Municipal Corporation (LMC)',
                                locality: issue.zoneName || 'Lucknow',
                              });
                              setActionMsg(`Accountability ticket ${ticket.id} opened for ${issue.trackingCode}.`);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 inline-flex items-center gap-1"
                          >
                            <ShieldAlert className="w-3 h-3" />
                            Escalate
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
