import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ClipboardList, ShieldCheck } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { useCivicIntelligence } from '../context/CivicIntelligenceContext';
import { isIssueOverdue } from '../services/accountabilityService';
import {
  CATEGORY_LABELS,
  CityZone,
  CivicIssue,
  Department,
  IssueCategory,
  IssueStatus,
  PotholeRecord,
  PotholeStatus,
  SeverityLevel,
  STATUS_LABELS,
  UserSummary,
} from '../types/citypulse';
import { CategoryPill, DemoBadge, PriorityBadge, StatusBadge } from '../components/Badges';

export const AuthorityDashboard: React.FC = () => {
  const { demoMode, demoIssues, assignments, accountabilityTickets, assignOfficerWithSla } = useCivicIntelligence();
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [zones, setZones] = useState<CityZone[]>([]);
  const [workers, setWorkers] = useState<UserSummary[]>([]);
  const [potholes, setPotholes] = useState<PotholeRecord[]>([]);
  const [onlyOverdue, setOnlyOverdue] = useState(false);

  const [category, setCategory] = useState('');
  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('');
  const [zoneId, setZoneId] = useState('');

  const [assigning, setAssigning] = useState<CivicIssue | null>(null);
  const [deptId, setDeptId] = useState<number>(1);
  const [workerId, setWorkerId] = useState<string | number>('');
  const [notes, setNotes] = useState('');

  const load = async () => {
    const [iss, depts, zns, wrks, phs] = await Promise.all([
      apiClient.listIssues({ category, severity, status, zoneId }),
      apiClient.listDepartments(),
      apiClient.listZones(),
      apiClient.listWorkers(),
      apiClient.listPotholes(),
    ]);
    setIssues(iss);
    setDepartments(depts);
    setZones(zns);
    setWorkers(wrks);
    setPotholes(phs);
  };

  useEffect(() => {
    load();
  }, [category, severity, status, zoneId]);

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigning) return;
    await apiClient.assignIssue(assigning.id, deptId, workerId || undefined, notes);
    const deptName = departments.find((d) => d.id === deptId)?.name || 'Lucknow Municipal Corporation (LMC)';
    const officerName = workers.find((w) => String(w.id) === String(workerId))?.fullName || 'Zonal Nodal Officer';
    await assignOfficerWithSla({
      issueId: assigning.id,
      departmentName: deptName,
      officerName,
      officerId: workerId ? String(workerId) : undefined,
      slaHours: 48,
    });
    setAssigning(null);
    setNotes('');
    load();
  };

  const handlePotholeStatus = async (id: number, nextStatus: PotholeStatus) => {
    await apiClient.updatePotholeStatus(id, nextStatus);
    load();
  };

  const handleVerifyIssue = async (id: number) => {
    await apiClient.updateStatus(id, 'VERIFIED', 'Verified by Municipal Authority triage desk.');
    load();
  };

  const visibleIssues = React.useMemo(() => {
    const merged = demoMode
      ? [...issues, ...demoIssues.filter((d) => !issues.some((i) => i.id === d.id))]
      : issues;
    if (!onlyOverdue) return merged;
    return merged.filter((i) => isIssueOverdue(i, assignments.find((a) => a.issueId === String(i.id))));
  }, [issues, demoIssues, demoMode, onlyOverdue, assignments]);

  const criticalOpen = visibleIssues.filter((i) => i.priorityLevel === 'CRITICAL' && i.status !== 'RESOLVED').length;
  const unassignedCount = visibleIssues.filter((i) => !i.departmentId && i.status !== 'RESOLVED').length;
  const overdueCount = visibleIssues.filter((i) => isIssueOverdue(i, assignments.find((a) => a.issueId === String(i.id)))).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2">
            <ClipboardList className="w-7 h-7 text-teal-600" />
            Municipal Authority Operations Desk
          </h1>
          <p className="text-sm text-slate-600">
            Prioritized triage queue ranked by severity, safety risk, SLA deadlines ({overdueCount} overdue · {accountabilityTickets.length} accountability tickets).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setOnlyOverdue((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
              onlyOverdue ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-slate-700 border-slate-300'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Overdue Only ({overdueCount})
          </button>
          <Link to="/accountability" className="px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-sm font-semibold hover:bg-rose-100">
            Accountability Desk ({accountabilityTickets.length})
          </Link>
          <Link to="/departments" className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold hover:bg-slate-50">
            Manage Departments
          </Link>
          <Link to="/analytics" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800">
            Performance Analytics
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-4">
          <div className="text-xs text-slate-500">Total Filtered Issues</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{issues.length}</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-xs text-slate-500">Critical Open</div>
          <div className="text-2xl font-extrabold text-rose-600 mt-1">{criticalOpen}</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-xs text-slate-500">Awaiting Dept Assignment</div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1">{unassignedCount}</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-xs text-slate-500">Active Field Crews</div>
          <div className="text-2xl font-extrabold text-teal-700 mt-1">{workers.length}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="card-surface p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
          <option value="">All Categories</option>
          {(Object.keys(CATEGORY_LABELS) as IssueCategory[]).map((k) => (
            <option key={k} value={k}>
              {CATEGORY_LABELS[k]}
            </option>
          ))}
        </select>
        <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
          <option value="">All Severities</option>
          {(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as SeverityLevel[]).map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
          <option value="">All Statuses</option>
          {(Object.keys(STATUS_LABELS) as IssueStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <select value={zoneId} onChange={(e) => setZoneId(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
          <option value="">All Gurugram Zones</option>
          {zones.map((z) => (
            <option key={z.id} value={String(z.id)}>
              {z.name}
            </option>
          ))}
        </select>
      </div>

      {/* Triage Table */}
      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-500 uppercase">
              <th className="py-3 px-4">Issue</th>
              <th className="py-3 px-4">Priority</th>
              <th className="py-3 px-4">Zone & Category</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Assigned To</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visibleIssues.map((issue) => {
              const overdue = isIssueOverdue(issue, assignments.find((a) => a.issueId === String(issue.id)));
              return (
              <tr key={issue.id} className="hover:bg-slate-50/70">
                <td className="py-3.5 px-4 max-w-xs">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-mono font-semibold text-slate-500">{issue.trackingCode}</span>
                    <DemoBadge isDemo={issue.isDemoData} />
                    {overdue && (
                      <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-bold">
                        OVERDUE
                      </span>
                    )}
                  </div>
                  <Link to={`/issues/${issue.id}`} className="font-bold text-slate-900 hover:text-teal-700 block">
                    {issue.title}
                  </Link>
                  <div className="text-xs text-slate-500 truncate">{issue.addressText}</div>
                </td>
                <td className="py-3.5 px-4">
                  <PriorityBadge level={issue.priorityLevel} score={issue.priorityScore} />
                </td>
                <td className="py-3.5 px-4 space-y-1">
                  <CategoryPill category={issue.category} />
                  <div className="text-xs text-slate-500">{issue.zoneName}</div>
                </td>
                <td className="py-3.5 px-4">
                  <StatusBadge status={issue.status} />
                </td>
                <td className="py-3.5 px-4 text-xs text-slate-700">
                  <div>{issue.departmentName || 'Unassigned'}</div>
                  {issue.assignedWorkerName && <div className="text-slate-500">{issue.assignedWorkerName}</div>}
                </td>
                <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                  {(issue.status === 'REPORTED' || issue.status === 'AI_ANALYZED') && (
                    <button
                      type="button"
                      onClick={() => handleVerifyIssue(issue.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-sky-50 text-civic-600 text-xs font-semibold hover:bg-sky-100 inline-flex items-center gap-1"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Verify
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAssigning(issue);
                      setDeptId(issue.departmentId || departments[0]?.id || 1);
                      setWorkerId(issue.assignedWorkerId || '');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700"
                  >
                    Assign
                  </button>
                </td>
              </tr>
            );
            })}
          </tbody>
        </table>
      </div>

      {/* Assign Modal */}
      {assigning && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleAssignSubmit} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Assign {assigning.trackingCode}</h2>
            <p className="text-xs text-slate-600">{assigning.title}</p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
              <select
                value={deptId}
                onChange={(e) => setDeptId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Field Worker</label>
              <select
                value={String(workerId)}
                onChange={(e) => setWorkerId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">Assign later</option>
                {workers.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.fullName}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Dispatch instructions..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAssigning(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700"
              >
                Confirm Assignment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Pothole Complaints Verification Queue */}
      <div className="card-surface overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Lucknow Pothole Verification Queue ({potholes.length})
            </h2>
            <p className="text-xs text-slate-500">
              Verify, reject, or update repair progress for pothole complaints in Supabase PostgreSQL.
            </p>
          </div>
          <Link to="/potholes" className="text-xs font-semibold text-blue-600 hover:underline">
            Open Pothole Map →
          </Link>
        </div>
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-500 uppercase">
              <th className="py-3 px-4">Complaint</th>
              <th className="py-3 px-4">Locality &amp; Road</th>
              <th className="py-3 px-4">Severity</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Moderation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {potholes.slice(0, 15).map((p) => (
              <tr key={p.id} className="hover:bg-slate-50/70">
                <td className="py-3 px-4">
                  <div className="text-xs font-mono font-bold text-blue-700">
                    {p.complaintCode || `#${p.id}`} {p.isDemo ? '• DEMO DATA' : ''}
                  </div>
                  <div className="font-semibold text-slate-900">{p.title}</div>
                </td>
                <td className="py-3 px-4 text-xs text-slate-600">
                  <div className="font-semibold text-slate-800">{p.roadName}</div>
                  <div>{p.locality}</div>
                </td>
                <td className="py-3 px-4 text-xs font-bold">{p.severity}</td>
                <td className="py-3 px-4 text-xs font-semibold">{p.status}</td>
                <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                  {(['Verified', 'In Progress', 'Resolved', 'Rejected'] as PotholeStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={p.status === st}
                      onClick={() => handlePotholeStatus(p.id, st)}
                      className={`px-2 py-1 rounded-lg text-xs font-semibold border ${
                        p.status === st
                          ? 'bg-blue-600 text-white border-blue-600'
                          : st === 'Rejected'
                          ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
