import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, MapPin, PlusCircle, Radio, ShieldCheck, ThumbsUp } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import {
  CATEGORY_LABELS,
  CivicIssue,
  HAZARD_REPORT_CATEGORIES,
  IssueCategory,
  IssueStatus,
  LUCKNOW_LOCALITIES,
} from '../types/citypulse';
import { CityMapCanvas, isWithinLucknowBounds } from '../components/CityMapCanvas';
import { CategoryPill, PriorityBadge, ProvenanceBadge, StatusBadge } from '../components/Badges';

export const HazardsPage: React.FC = () => {
  const { user, latestHazardAlert } = useAuth();
  const navigate = useNavigate();
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [category, setCategory] = useState('');
  const [locality, setLocality] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const list = await apiClient.listIssues();
      const lucknowHazards = list.filter(
        (i) => isWithinLucknowBounds(i.latitude, i.longitude) && i.category !== 'ROAD_ACCIDENT'
      );
      setIssues(lucknowHazards);
      if (!selectedId && lucknowHazards.length > 0) setSelectedId(lucknowHazards[0].id);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [latestHazardAlert?.timestamp]);

  const isStaff = user?.role === 'MUNICIPAL_AUTHORITY' || user?.role === 'SUPER_ADMIN';

  const handleConfirmHazard = async (id: number) => {
    if (!user) return navigate('/auth');
    await apiClient.supportIssue(id, 'Confirmed active Lucknow road hazard.');
    setFeedback('Hazard confirmed. Priority score updated.');
    load();
  };

  const handleAdminStatus = async (id: number, nextStatus: IssueStatus) => {
    await apiClient.updateStatus(id, nextStatus, `Road hazard updated to ${nextStatus}`);
    setFeedback(`Hazard status moved to ${nextStatus}. Nearby Lucknow users notified.`);
    load();
  };

  const filtered = useMemo(() => {
    return issues.filter((i) => {
      if (category && i.category !== category) return false;
      if (statusFilter && i.status !== statusFilter) return false;
      if (locality) {
        const lq = locality.toLowerCase();
        if (!(i.zoneName || '').toLowerCase().includes(lq) && !(i.addressText || '').toLowerCase().includes(lq)) {
          return false;
        }
      }
      return true;
    });
  }, [issues, category, statusFilter, locality]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Radio className="w-6 h-6 text-orange-600" />
            Real-Time Lucknow Road Hazard Alerts
          </h1>
          <p className="text-sm text-slate-600">
            Live alerts for potholes, fallen trees, waterlogging, open manholes, construction obstacles, and signal failures.
          </p>
        </div>
        <Link
          to="/report"
          className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700 inline-flex items-center gap-1.5"
        >
          <PlusCircle className="w-4 h-4" />
          Report Road Hazard
        </Link>
      </div>

      {feedback && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">{feedback}</div>}

      {/* Filters */}
      <div className="card-surface p-4 grid sm:grid-cols-3 gap-3">
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value="">All Hazard Types</option>
          {HAZARD_REPORT_CATEGORIES.map((c: IssueCategory) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>

        <select value={locality} onChange={(e) => setLocality(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value="">All Lucknow Localities</option>
          {LUCKNOW_LOCALITIES.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>

        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value="">All Statuses</option>
          <option value="REPORTED">Pending (Reported)</option>
          <option value="VERIFIED">Verified</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="RESOLVED">Resolved</option>
        </select>
      </div>

      {loading ? (
        <div className="card-surface p-10 text-center text-sm text-slate-500">Loading live Lucknow hazards...</div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7">
            <CityMapCanvas
              issues={filtered}
              selectedIssueId={selectedId}
              onSelectIssue={(i) => setSelectedId(i.id)}
              heightClass="h-[500px]"
            />
          </div>

          <div className="lg:col-span-5 space-y-3 max-h-[500px] overflow-y-auto pr-1">
            {filtered.length === 0 ? (
              <div className="card-surface p-8 text-center text-sm text-slate-500">
                No hazards match your filters.
              </div>
            ) : (
              filtered.map((hazard) => (
                <div
                  key={hazard.id}
                  onClick={() => setSelectedId(hazard.id)}
                  className={`card-surface p-4 space-y-2.5 cursor-pointer transition-colors ${
                    selectedId === hazard.id ? 'border-blue-500 bg-blue-50/30' : 'hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-blue-700">{hazard.trackingCode}</span>
                    <div className="flex items-center gap-1.5">
                      <ProvenanceBadge isDemo={hazard.isDemoData} status={hazard.status} />
                      <PriorityBadge level={hazard.priorityLevel} score={hazard.priorityScore} />
                    </div>
                  </div>

                  <Link to={`/issues/${hazard.id}`} className="block text-sm font-bold text-slate-900 hover:text-blue-600">
                    {hazard.title}
                  </Link>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <CategoryPill category={hazard.category} />
                    <StatusBadge status={hazard.status} />
                  </div>

                  <div className="text-xs text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                    <span className="truncate">{hazard.addressText || hazard.zoneName}</span>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleConfirmHazard(hazard.id);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      Confirm Hazard ({hazard.supportCount})
                    </button>

                    {isStaff && (
                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        {hazard.status === 'REPORTED' && (
                          <button
                            type="button"
                            onClick={() => handleAdminStatus(hazard.id, 'VERIFIED')}
                            className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 inline-flex items-center gap-1"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Verify & Alert
                          </button>
                        )}
                        {hazard.status !== 'RESOLVED' && (
                          <button
                            type="button"
                            onClick={() => handleAdminStatus(hazard.id, 'IN_PROGRESS')}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            In Progress
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
