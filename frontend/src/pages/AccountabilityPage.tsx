import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Building2, CheckCircle2, Clock, FileWarning, RotateCcw, ShieldAlert } from 'lucide-react';
import { useCivicIntelligence } from '../context/CivicIntelligenceContext';
import { useAuth } from '../context/AuthContext';
import {
  ACCOUNTABILITY_FAILURE_LABELS,
  computeDepartmentAccountabilityMetrics,
  isIssueOverdue,
} from '../services/accountabilityService';
import { AccountabilityFailureCategory, AccountabilityTicketStatus } from '../types/civicIntelligence';

const TICKET_STATUS_STYLE: Record<AccountabilityTicketStatus, string> = {
  OPEN: 'bg-rose-50 text-rose-800 border-rose-200',
  UNDER_REVIEW: 'bg-amber-50 text-amber-800 border-amber-200',
  ACTION_ORDERED: 'bg-purple-50 text-purple-800 border-purple-200',
  RESOLVED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  UNSUBSTANTIATED: 'bg-slate-100 text-slate-700 border-slate-300',
};

export const AccountabilityPage: React.FC = () => {
  const { user } = useAuth();
  const {
    demoMode,
    demoIssues,
    assignments,
    inspections,
    accountabilityTickets,
    fileAccountabilityTicket,
    moderateAccountabilityTicket,
    reopenComplaintWithEscalation,
  } = useCivicIntelligence();

  const [linkedIssueId, setLinkedIssueId] = useState(demoIssues[10] ? String(demoIssues[10].id) : '');
  const [failureCategory, setFailureCategory] = useState<AccountabilityFailureCategory>('NO_ACTION_TAKEN');
  const [departmentName, setDepartmentName] = useState('Lucknow Municipal Corporation (LMC)');
  const [description, setDescription] = useState('');
  const [evidenceNotes, setEvidenceNotes] = useState('');
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const canModerate = user?.role === 'MUNICIPAL_AUTHORITY' || user?.role === 'SUPER_ADMIN';

  const overdueIssues = useMemo(
    () => demoIssues.filter((i) => isIssueOverdue(i, assignments.find((a) => a.issueId === String(i.id)))),
    [demoIssues, assignments]
  );

  const deptMetrics = useMemo(
    () => computeDepartmentAccountabilityMetrics(demoIssues, assignments, accountabilityTickets),
    [demoIssues, assignments, accountabilityTickets]
  );

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setFeedback('');
    if (!linkedIssueId && !evidenceNotes.trim()) {
      setErrorMsg('Please select a linked complaint or provide concrete evidence notes.');
      return;
    }
    const linked = demoIssues.find((i) => String(i.id) === linkedIssueId);
    const created = await fileAccountabilityTicket({
      linkedIssueId: linkedIssueId || null,
      linkedIssueTitle: linked?.title || null,
      failureCategory,
      description,
      evidenceNotes,
      departmentName,
      locality: linked?.zoneName || 'Lucknow',
    });
    setFeedback(`Evidence-based accountability ticket ${created.id} submitted for independent review.`);
    setDescription('');
    setEvidenceNotes('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="w-7 h-7 text-rose-600" />
            Authority Accountability &amp; Escalation Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Track overdue infrastructure SLAs, reopened complaints, field inspection timestamps, and evidence-backed accountability escalation tickets.
          </p>
        </div>
        {demoMode && (
          <span className="px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-950 text-xs font-bold">
            DEMO DATA ({overdueIssues.length} Overdue · {accountabilityTickets.length} Tickets)
          </span>
        )}
      </div>

      {/* Safeguard Callout */}
      <div className="p-4 rounded-2xl border border-slate-300 bg-slate-50 text-xs text-slate-700">
        <strong>Evidence-Based Review Standard:</strong> Accountability reports require linked complaint history or factual evidence notes/photos and undergo supervisory review before any formal finding is recorded.
      </div>

      {/* Department Accountability Matrix */}
      <div className="card-surface p-6 space-y-4 overflow-x-auto">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Building2 className="w-5 h-5 text-teal-600" />
          Department SLA &amp; Resolution Accountability Matrix
        </h2>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 uppercase">
              <th className="py-2.5 px-3">Department</th>
              <th className="py-2.5 px-3">Assigned</th>
              <th className="py-2.5 px-3">Pending</th>
              <th className="py-2.5 px-3">Overdue SLA</th>
              <th className="py-2.5 px-3">Resolved</th>
              <th className="py-2.5 px-3">Reopened</th>
              <th className="py-2.5 px-3">Escalated</th>
              <th className="py-2.5 px-3">Acc. Tickets</th>
              <th className="py-2.5 px-3">Avg Resolution</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {deptMetrics.map((m) => (
              <tr key={m.departmentName} className="hover:bg-slate-50">
                <td className="py-3 px-3 font-bold text-slate-900">{m.departmentName}</td>
                <td className="py-3 px-3 font-mono">{m.assignedCount}</td>
                <td className="py-3 px-3 font-mono">{m.pendingCount}</td>
                <td className="py-3 px-3 font-mono font-bold text-purple-700">{m.overdueCount}</td>
                <td className="py-3 px-3 font-mono text-emerald-700">{m.resolvedCount}</td>
                <td className="py-3 px-3 font-mono text-amber-700">{m.reopenedCount}</td>
                <td className="py-3 px-3 font-mono text-rose-700">{m.escalatedCount}</td>
                <td className="py-3 px-3 font-mono font-bold text-rose-700">{m.accountabilityTicketsCount}</td>
                <td className="py-3 px-3 font-mono">{m.avgResolutionHours ? `${m.avgResolutionHours}h` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Overdue Watchlist + New Evidence-Based Accountability Form */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 card-surface p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Clock className="w-5 h-5 text-purple-600" />
            Automatic Overdue Complaints Watchlist ({overdueIssues.length})
          </h2>
          <div className="space-y-2.5">
            {overdueIssues.map((issue) => (
              <div key={issue.id} className="p-3.5 rounded-xl border border-purple-200 bg-purple-50/40 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link to={`/issues/${issue.id}`} className="font-mono font-bold text-purple-800 hover:underline">
                    {issue.trackingCode}
                  </Link>
                  <span className="px-2 py-0.5 rounded bg-purple-600 text-white text-[10px] font-bold">
                    PAST SLA DEADLINE
                  </span>
                </div>
                <Link to={`/issues/${issue.id}`} className="font-bold text-slate-900 block">
                  {issue.title}
                </Link>
                <div className="text-slate-600">
                  {issue.zoneName} · {issue.departmentName} · Worker: {issue.assignedWorkerName}
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      await reopenComplaintWithEscalation(issue.id, 'Escalated from Overdue Watchlist.');
                      setFeedback(`Reopened ${issue.trackingCode} and bumped escalation level.`);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white border border-purple-300 text-purple-900 font-semibold hover:bg-purple-100 inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reopen &amp; Escalate
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmitTicket} className="lg:col-span-6 card-surface p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileWarning className="w-5 h-5 text-rose-600" />
            File Evidence-Based Accountability Complaint
          </h2>
          {feedback && <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">{feedback}</div>}
          {errorMsg && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">{errorMsg}</div>}

          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Failure Category</label>
              <select
                value={failureCategory}
                onChange={(e) => setFailureCategory(e.target.value as AccountabilityFailureCategory)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                {(Object.keys(ACCOUNTABILITY_FAILURE_LABELS) as AccountabilityFailureCategory[]).map((k) => (
                  <option key={k} value={k}>
                    {ACCOUNTABILITY_FAILURE_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Linked Complaint</label>
              <select
                value={linkedIssueId}
                onChange={(e) => setLinkedIssueId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="">Standalone Ticket (Evidence Required)</option>
                {demoIssues.slice(0, 20).map((item) => (
                  <option key={item.id} value={String(item.id)}>
                    {item.trackingCode} · {item.title.slice(0, 36)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="text-xs">
            <label className="block font-semibold text-slate-700 mb-1">Concerned Department</label>
            <select
              value={departmentName}
              onChange={(e) => setDepartmentName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
            >
              <option>Lucknow Municipal Corporation (LMC)</option>
              <option>PWD Lucknow</option>
              <option>Lucknow Development Authority (LDA)</option>
              <option>Lucknow Traffic &amp; Road Safety</option>
              <option>Jal Kal &amp; Drainage Wing</option>
            </select>
          </div>

          <textarea
            required
            minLength={10}
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what failed in the resolution or inspection process..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />

          <input
            value={evidenceNotes}
            onChange={(e) => setEvidenceNotes(e.target.value)}
            placeholder="Factual evidence summary (timestamps, before/after photo observation)..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
          >
            Submit Accountability Ticket for Review
          </button>
        </form>
      </div>

      {/* Accountability Tickets Feed + Inspections */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Accountability Tickets ({accountabilityTickets.length})</h2>
          {accountabilityTickets.map((ticket) => (
            <div key={ticket.id} className="card-surface p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-rose-700">{ticket.id}</span>
                  <span className={`px-2 py-0.5 rounded-full font-bold border ${TICKET_STATUS_STYLE[ticket.status]}`}>
                    {ticket.status}
                  </span>
                  {ticket.linkedIssueId && (
                    <Link to={`/issues/${ticket.linkedIssueId}`} className="text-blue-600 font-semibold hover:underline">
                      Linked #{ticket.linkedIssueId}
                    </Link>
                  )}
                </div>
                <span className="text-slate-500">{ticket.locality}</span>
              </div>
              <div className="font-bold text-slate-900">{ACCOUNTABILITY_FAILURE_LABELS[ticket.failureCategory]}</div>
              <p className="text-slate-700">{ticket.description}</p>
              <div className="text-slate-500">
                <strong>Evidence:</strong> {ticket.evidenceNotes} · Dept: {ticket.departmentName}
              </div>
              {ticket.moderatorNotes && (
                <div className="text-indigo-800 bg-indigo-50 p-2 rounded-lg border border-indigo-200">
                  <strong>Moderator Note:</strong> {ticket.moderatorNotes}
                </div>
              )}
              {canModerate && ticket.status !== 'RESOLVED' && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      void moderateAccountabilityTicket(ticket.id, 'ACTION_ORDERED', 'Supervisory re-inspection ordered within 24h.')
                    }
                    className="px-2.5 py-1 rounded-lg bg-purple-600 text-white font-semibold hover:bg-purple-700 inline-flex items-center gap-1"
                  >
                    <AlertTriangle className="w-3 h-3" />
                    Order Action
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void moderateAccountabilityTicket(ticket.id, 'RESOLVED', 'Corrective field repair verified.')
                    }
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 inline-flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    Mark Resolved
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="lg:col-span-5 card-surface p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Field Inspection Verification Log ({inspections.length})</h2>
          <div className="space-y-2.5">
            {inspections.map((insp) => (
              <div key={insp.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{insp.workerName}</span>
                  <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-semibold">
                    {insp.inspectionStatus} ({insp.repairProgressPct}%)
                  </span>
                </div>
                <div className="text-slate-700">{insp.issueTitle}</div>
                <div className="text-slate-500">{insp.findings}</div>
                <div className="text-[11px] text-slate-400">
                  {insp.locality} · {new Date(insp.inspectedAt).toLocaleString('en-IN')}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
