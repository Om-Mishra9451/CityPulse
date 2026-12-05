import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, GitCommitHorizontal, Search, Wrench } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { CivicIssue, IssueStatus, STATUS_LABELS } from '../types/citypulse';
import { CategoryPill, PriorityBadge, StatusBadge } from '../components/Badges';

const REPAIR_STAGES = [
  { key: 'REPORTED', label: 'Reported' },
  { key: 'VERIFIED', label: 'Verified' },
  { key: 'ASSIGNED', label: 'Assigned' },
  { key: 'IN_PROGRESS', label: 'Repair in Progress' },
  { key: 'RESOLVED', label: 'Resolved' },
] as const;

function resolveStageIndex(status: IssueStatus): number {
  if (status === 'RESOLVED') return 4;
  if (status === 'IN_PROGRESS' || status === 'RESOLUTION_SUBMITTED' || status === 'CITIZEN_VERIFICATION' || status === 'REOPENED') {
    return 3;
  }
  if (status === 'ASSIGNED') return 2;
  if (status === 'VERIFIED') return 1;
  return 0;
}

export const RepairTrackingPage: React.FC = () => {
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiClient
      .listIssues()
      .then((list) => {
        setIssues(list);
        if (list.length > 0) setSelectedId(list[0].id);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return issues;
    return issues.filter(
      (i) =>
        i.trackingCode.toLowerCase().includes(q) ||
        i.title.toLowerCase().includes(q) ||
        (i.addressText || '').toLowerCase().includes(queryOrEmpty(q))
    );
  }, [issues, search]);

  const selected = useMemo(
    () => filtered.find((i) => i.id === selectedId) || filtered[0] || null,
    [filtered, selectedId]
  );

  const stageIdx = selected ? resolveStageIndex(selected.status) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <GitCommitHorizontal className="w-6 h-6 text-blue-600" />
          Road Repair Tracking & Lifecycle
        </h1>
        <p className="text-sm text-slate-600">
          Inspect live progress from initial report through verification, crew assignment, on-site repair, and closure.
        </p>
      </div>

      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">Loading repair tracking records...</div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* Issue List */}
          <div className="lg:col-span-5 card-surface p-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tracking code or road..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {filtered.map((issue) => {
                const active = selected?.id === issue.id;
                return (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => setSelectedId(issue.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors space-y-1.5 ${
                      active ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-blue-700">{issue.trackingCode}</span>
                      <StatusBadge status={issue.status} />
                    </div>
                    <div className="text-sm font-semibold text-slate-900 line-clamp-1">{issue.title}</div>
                    <div className="text-xs text-slate-500 line-clamp-1">{issue.addressText || issue.zoneName}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visual Lifecycle + Progress History */}
          <div className="lg:col-span-7 space-y-5">
            {!selected ? (
              <div className="card-surface p-8 text-center text-sm text-slate-500">Select an issue to inspect repair progress.</div>
            ) : (
              <>
                <div className="card-surface p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-bold text-blue-700">{selected.trackingCode}</span>
                        <CategoryPill category={selected.category} />
                        <PriorityBadge level={selected.priorityLevel} score={selected.priorityScore} />
                      </div>
                      <h2 className="text-lg font-bold text-slate-900">{selected.title}</h2>
                      <p className="text-xs text-slate-600">{selected.addressText || selected.zoneName}</p>
                    </div>
                    <Link
                      to={`/issues/${selected.id}`}
                      className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 shrink-0"
                    >
                      Open Issue Page
                    </Link>
                  </div>

                  {/* 5-Step Visual Complaint Lifecycle */}
                  <div className="pt-2">
                    <div className="text-xs font-bold text-slate-700 mb-3">Repair Lifecycle Progress</div>
                    <div className="grid grid-cols-5 gap-2">
                      {REPAIR_STAGES.map((stage, idx) => {
                        const completed = idx < stageIdx || (idx === 4 && selected.status === 'RESOLVED');
                        const current = idx === stageIdx && selected.status !== 'RESOLVED';
                        return (
                          <div key={stage.key} className="space-y-1.5 text-center">
                            <div
                              className={`h-2.5 rounded-full ${
                                completed ? 'bg-emerald-600' : current ? 'bg-blue-600' : 'bg-slate-200'
                              }`}
                            />
                            <div
                              className={`text-[11px] font-semibold leading-tight ${
                                completed ? 'text-emerald-700' : current ? 'text-blue-700' : 'text-slate-400'
                              }`}
                            >
                              {stage.label}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <Wrench className="w-4 h-4 text-blue-600" />
                      <span>Department: {selected.departmentName || 'Pending Assignment'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Assigned Crew: {selected.assignedWorkerName || 'Unassigned'}</span>
                    </div>
                  </div>
                </div>

                {/* Progress History & Timestamps */}
                <div className="card-surface p-6 space-y-4">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-blue-600" />
                    Progress History & Timestamps
                  </h3>
                  <div className="space-y-3">
                    {selected.history.map((h) => (
                      <div key={h.id} className="flex items-start gap-3 border-l-2 border-blue-500 pl-3.5 py-0.5 text-xs">
                        <div className="flex-1">
                          <div className="font-bold text-slate-900">
                            {STATUS_LABELS[h.toStatus]}{' '}
                            <span className="font-normal text-slate-500">· {h.changedByRole.replace('_', ' ')}</span>
                          </div>
                          {h.remarks && <div className="text-slate-600 mt-0.5">{h.remarks}</div>}
                          <div className="text-[11px] text-slate-400 mt-0.5">{new Date(h.createdAt).toLocaleString()}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

function queryOrEmpty(q: string): string {
  return q;
}
