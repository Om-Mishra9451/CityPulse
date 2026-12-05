import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutGrid, ListChecks, MapPin, PlusCircle, Search, Table as TableIcon } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import {
  CATEGORY_LABELS,
  CivicIssue,
  IssueCategory,
  IssueStatus,
  ROAD_REPORT_CATEGORIES,
  STATUS_LABELS,
} from '../types/citypulse';
import { CategoryPill, DemoBadge, PriorityBadge, StatusBadge } from '../components/Badges';

export const RoadIssuesPage: React.FC = () => {
  const { user, globalSearch } = useAuth();
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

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

  const isStaff = user?.role === 'MUNICIPAL_AUTHORITY' || user?.role === 'SUPER_ADMIN';

  const handleQuickStatus = async (id: number, nextStatus: IssueStatus) => {
    await apiClient.updateStatus(id, nextStatus, `Status updated to ${STATUS_LABELS[nextStatus]}`);
    load();
  };

  const query = (search || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return issues.filter((i) => {
      if (category && i.category !== category) return false;
      if (status && i.status !== status) return false;
      if (query) {
        return (
          i.trackingCode.toLowerCase().includes(query) ||
          i.title.toLowerCase().includes(query) ||
          (i.addressText || '').toLowerCase().includes(query) ||
          (i.zoneName || '').toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [issues, category, status, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ListChecks className="w-6 h-6 text-blue-600" />
            Road Issues Management
          </h1>
          <p className="text-sm text-slate-600">
            Search, filter, and monitor every reported road defect, waterlogging hotspot, or traffic complaint.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                viewMode === 'table' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                viewMode === 'cards' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Cards
            </button>
          </div>
          <Link
            to="/report"
            className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700 inline-flex items-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            New Report
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="card-surface p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by ID, road name, locality, or title..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value="">All Categories</option>
          {ROAD_REPORT_CATEGORIES.map((c: IssueCategory) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value="">All Statuses</option>
          {(['REPORTED', 'UNDER_REVIEW', 'VERIFIED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'] as IssueStatus[]).map(
            (s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            )
          )}
        </select>
      </div>

      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">Loading road issues...</div>
      ) : filtered.length === 0 ? (
        <div className="card-surface p-10 text-center text-sm text-slate-500">
          No road issues match your filter criteria.
        </div>
      ) : viewMode === 'table' ? (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-500 uppercase">
                <th className="py-3 px-4">Issue ID</th>
                <th className="py-3 px-4">Title & Category</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Reported Date</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Current Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((issue) => (
                <tr key={issue.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="font-mono text-xs font-bold text-blue-700">{issue.trackingCode}</div>
                    <DemoBadge isDemo={issue.isDemoData} />
                  </td>
                  <td className="py-3.5 px-4 max-w-xs space-y-1">
                    <Link to={`/issues/${issue.id}`} className="font-semibold text-slate-900 hover:text-blue-600 block">
                      {issue.title}
                    </Link>
                    <CategoryPill category={issue.category} />
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-600 max-w-[200px]">
                    <div className="truncate">{issue.addressText || issue.zoneName}</div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                    {new Date(issue.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-3.5 px-4">
                    <PriorityBadge level={issue.priorityLevel} score={issue.priorityScore} />
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={issue.status} />
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                    {isStaff && (issue.status === 'REPORTED' || issue.status === 'UNDER_REVIEW' || issue.status === 'AI_ANALYZED') && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleQuickStatus(issue.id, 'VERIFIED')}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100"
                        >
                          Verify
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickStatus(issue.id, 'REJECTED')}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    <Link
                      to={`/issues/${issue.id}`}
                      className="px-3 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-block"
                    >
                      Inspect
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((issue) => (
            <Link
              key={issue.id}
              to={`/issues/${issue.id}`}
              className="card-surface p-5 space-y-3 hover:border-blue-300 transition-colors flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold text-blue-700">{issue.trackingCode}</span>
                  <PriorityBadge level={issue.priorityLevel} score={issue.priorityScore} />
                </div>
                <div className="text-sm font-bold text-slate-900">{issue.title}</div>
                <div className="flex flex-wrap gap-1.5">
                  <CategoryPill category={issue.category} />
                  <StatusBadge status={issue.status} />
                </div>
              </div>
              <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1 truncate max-w-[190px]">
                  <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  {issue.addressText || issue.zoneName}
                </span>
                <span>{new Date(issue.createdAt).toLocaleDateString()}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
