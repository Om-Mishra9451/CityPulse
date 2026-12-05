import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  AlertTriangle,
  Ambulance,
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileWarning,
  MapPin,
  Navigation,
  Newspaper,
  PhoneCall,
  PlusCircle,
  Radio,
  Search,
} from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import {
  BlackspotResponse,
  CATEGORY_LABELS,
  CivicIssue,
  HospitalItem,
  IssueCategory,
  IssueStatus,
  LUCKNOW_LOCALITIES,
  NewsArticle,
  ROAD_REPORT_CATEGORIES,
  STATUS_LABELS,
} from '../types/citypulse';
import { CityMapCanvas, isWithinLucknowBounds } from '../components/CityMapCanvas';
import { CategoryPill, PriorityBadge, ProvenanceBadge, StatusBadge } from '../components/Badges';

export const LandingPage: React.FC = () => {
  const { globalSearch } = useAuth();
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [hospitals, setHospitals] = useState<HospitalItem[]>([]);
  const [blackspotData, setBlackspotData] = useState<BlackspotResponse | null>(null);
  const [accidentNews, setAccidentNews] = useState<NewsArticle[]>([]);
  const [newsLoading, setNewsLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [selectedIssue, setSelectedIssue] = useState<CivicIssue | null>(null);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [localityFilter, setLocalityFilter] = useState('');
  const [localSearch, setLocalSearch] = useState('');

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiClient.listIssues(),
      apiClient.getHospitals(26.8489, 80.9425),
      apiClient.getBlackspots(),
    ])
      .then(([list, hospRes, blkRes]) => {
        const lko = list.filter((i) => isWithinLucknowBounds(i.latitude, i.longitude));
        setIssues(lko);
        setHospitals(hospRes.hospitals || []);
        setBlackspotData(blkRes);
        if (lko.length > 0) setSelectedIssue(lko[0]);
      })
      .finally(() => setLoading(false));

    setNewsLoading(true);
    apiClient
      .getNews({ category: 'ROAD_ACCIDENTS', city: 'Lucknow', max: 3 })
      .then((res) => setAccidentNews(res.articles || []))
      .finally(() => setNewsLoading(false));
  }, []);

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredIssues = useMemo(() => {
    return issues.filter((i) => {
      if (categoryFilter && i.category !== categoryFilter) return false;
      if (statusFilter && i.status !== statusFilter) return false;
      if (localityFilter) {
        const lq = localityFilter.toLowerCase();
        if (!(i.zoneName || '').toLowerCase().includes(lq) && !(i.addressText || '').toLowerCase().includes(lq)) {
          return false;
        }
      }
      if (effectiveSearch) {
        return (
          i.title.toLowerCase().includes(effectiveSearch) ||
          i.trackingCode.toLowerCase().includes(effectiveSearch) ||
          (i.addressText || '').toLowerCase().includes(effectiveSearch) ||
          (i.zoneName || '').toLowerCase().includes(effectiveSearch)
        );
      }
      return true;
    });
  }, [issues, categoryFilter, statusFilter, localityFilter, effectiveSearch]);

  const stats = useMemo(() => {
    const total = filteredIssues.length;
    const resolved = filteredIssues.filter((i) => i.status === 'RESOLVED').length;
    const pending = filteredIssues.filter((i) => i.status !== 'RESOLVED' && i.status !== 'REJECTED').length;
    const accidents = filteredIssues.filter((i) => i.category === 'ROAD_ACCIDENT').length;
    return { total, pending, resolved, accidents };
  }, [filteredIssues]);

  const activeSelection = useMemo(() => {
    if (selectedIssue && filteredIssues.some((i) => i.id === selectedIssue.id)) return selectedIssue;
    return filteredIssues[0] || null;
  }, [selectedIssue, filteredIssues]);

  return (
    <div className="space-y-6">
      {/* Header + Immediate Emergency Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Lucknow Road Safety & Accident Prevention Intelligence
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Monitor road hazards, accident black spots, nearby Lucknow trauma hospitals, and live road safety alerts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="tel:112"
            className="px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs sm:text-sm font-bold hover:bg-red-700 inline-flex items-center gap-1.5 shadow-sm"
          >
            <PhoneCall className="w-4 h-4" />
            Emergency 112
          </a>
          <Link
            to="/emergency"
            className="px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs sm:text-sm font-semibold hover:bg-red-100 inline-flex items-center gap-1.5"
          >
            <Ambulance className="w-4 h-4" />
            Accident Assistance
          </Link>
          <Link
            to="/potholes"
            className="px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 text-xs sm:text-sm font-semibold hover:bg-blue-100 inline-flex items-center gap-1.5"
          >
            <MapPin className="w-4 h-4" />
            Pothole Map
          </Link>
          <Link
            to="/report"
            className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700 inline-flex items-center gap-1.5 shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            Report Hazard
          </Link>
        </div>
      </div>

      {/* Four Overview Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-5 flex items-start justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">Total Road Issues</div>
            <div className="text-3xl font-bold text-slate-900 mt-1.5">{stats.total}</div>
            <div className="text-[11px] text-slate-500 mt-1">Lucknow localities</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <FileWarning className="w-5 h-5" />
          </div>
        </div>

        <div className="card-surface p-5 flex items-start justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">Pending Complaints</div>
            <div className="text-3xl font-bold text-orange-600 mt-1.5">{stats.pending}</div>
            <div className="text-[11px] text-slate-500 mt-1">Active / awaiting repair</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="card-surface p-5 flex items-start justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">Resolved Issues</div>
            <div className="text-3xl font-bold text-emerald-600 mt-1.5">{stats.resolved}</div>
            <div className="text-[11px] text-slate-500 mt-1">Verified closed</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="card-surface p-5 flex items-start justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">Accident & Black Spots</div>
            <div className="text-3xl font-bold text-red-600 mt-1.5">
              {stats.accidents}{' '}
              <span className="text-sm font-semibold text-slate-500">/ {blackspotData?.totalBlackspots ?? 0} clusters</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {newsLoading ? 'Loading GNews...' : `${accidentNews.length} live GNews alerts`}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card-surface p-3.5 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Search Lucknow road or crossing..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white"
          />
        </div>
        <select value={localityFilter} onChange={(e) => setLocalityFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value="">All Lucknow Localities</option>
          {LUCKNOW_LOCALITIES.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value="">All Hazard & Accident Types</option>
          {ROAD_REPORT_CATEGORIES.map((c: IssueCategory) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value="">All Statuses</option>
          {(['REPORTED', 'UNDER_REVIEW', 'VERIFIED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'] as IssueStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>

      {/* Map-First Core + Selected Marker Info Panel */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-3">
          {loading ? (
            <div className="card-surface h-[500px] flex items-center justify-center text-sm text-slate-500">
              Loading Lucknow Road Safety Map...
            </div>
          ) : (
            <CityMapCanvas
              issues={filteredIssues}
              hospitals={hospitals}
              blackspots={blackspotData?.blackspots || []}
              selectedIssueId={activeSelection?.id || null}
              onSelectIssue={(issue) => setSelectedIssue(issue)}
              heightClass="h-[500px]"
            />
          )}

          {/* Data Accuracy Legend */}
          <div className="card-surface px-4 py-2.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
            <span className="font-bold text-slate-900">Data Accuracy Labels:</span>
            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">Live GNews API</span>
            <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold">Citizen Reported</span>
            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">Admin Verified</span>
            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">Pilot Sample (Demo)</span>
            <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold">AI Advisory (Unverified)</span>
          </div>
        </div>

        {/* Marker Info Panel + Live GNews */}
        <div className="lg:col-span-4 space-y-4">
          <div className="card-surface p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h2 className="text-sm font-bold text-slate-900">Selected Road Location</h2>
              <Link to="/hazards" className="text-xs font-semibold text-blue-600 hover:underline">
                Live Hazards →
              </Link>
            </div>

            {!activeSelection ? (
              <div className="py-6 text-center text-xs text-slate-500">No markers match the current filters.</div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-xs font-mono font-bold text-blue-700">{activeSelection.trackingCode}</span>
                  <div className="flex items-center gap-1.5">
                    <ProvenanceBadge isDemo={activeSelection.isDemoData} status={activeSelection.status} />
                    <PriorityBadge level={activeSelection.priorityLevel} score={activeSelection.priorityScore} />
                  </div>
                </div>
                <h3 className="text-base font-bold text-slate-900">{activeSelection.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{activeSelection.description}</p>
                <div className="flex flex-wrap gap-1.5">
                  <CategoryPill category={activeSelection.category} />
                  <StatusBadge status={activeSelection.status} />
                </div>
                <div className="space-y-1 pt-2 border-t border-slate-100 text-xs text-slate-600">
                  <div className="flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                    <span>{activeSelection.addressText || activeSelection.zoneName}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{new Date(activeSelection.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link
                    to={`/issues/${activeSelection.id}`}
                    className="py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 flex items-center justify-center gap-1"
                  >
                    Details <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${activeSelection.latitude},${activeSelection.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 flex items-center justify-center gap-1"
                  >
                    <Navigation className="w-3.5 h-3.5 text-blue-600" />
                    Navigate
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Live GNews Lucknow Feed */}
          <div className="card-surface p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Newspaper className="w-4 h-4 text-blue-600" />
                Live GNews Lucknow Alerts
              </h2>
              <Link to="/accidents" className="text-xs font-semibold text-blue-600 hover:underline">
                View All →
              </Link>
            </div>
            {newsLoading ? (
              <div className="text-xs text-slate-500 py-2">Loading live news...</div>
            ) : accidentNews.length === 0 ? (
              <div className="text-xs text-slate-500 py-2">No recent accident articles available right now.</div>
            ) : (
              <div className="space-y-2">
                {accidentNews.map((a) => (
                  <a
                    key={a.id}
                    href={a.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block p-3 rounded-xl border border-slate-200/80 hover:border-blue-300 hover:bg-slate-50 transition-colors"
                  >
                    <div className="text-xs font-semibold text-slate-900 line-clamp-2">{a.title}</div>
                    <div className="flex items-center justify-between mt-1 text-[11px] text-slate-500">
                      <span>{a.locationHint} · {a.sourceName}</span>
                      <ExternalLink className="w-3 h-3 text-blue-600 shrink-0" />
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Integrated 6-Module Safety Strip */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Link to="/emergency" className="card-surface p-5 hover:border-red-300 transition-colors space-y-2">
          <div className="flex items-center justify-between">
            <span className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
              <Ambulance className="w-5 h-5" />
            </span>
            <span className="text-xs font-bold text-red-600">112 SOS Ready →</span>
          </div>
          <h3 className="text-sm font-bold text-slate-900">1. Emergency Assistance & Nearby Hospitals</h3>
          <p className="text-xs text-slate-600">
            One-tap 112 helpline, accident reporting with GPS sharing, and {hospitals.length} Lucknow trauma hospitals.
          </p>
        </Link>

        <Link to="/blackspots" className="card-surface p-5 hover:border-orange-300 transition-colors space-y-2">
          <div className="flex items-center justify-between">
            <span className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
              <AlertOctagon className="w-5 h-5" />
            </span>
            <span className="text-xs font-bold text-orange-600">{blackspotData?.totalBlackspots ?? 0} Hotspots →</span>
          </div>
          <h3 className="text-sm font-bold text-slate-900">2. Accident Black Spot Map & History</h3>
          <p className="text-xs text-slate-600">
            Advisory risk scores across Gomti Nagar, Hazratganj, Charbagh, Chinhat, Jankipuram & more.
          </p>
        </Link>

        <Link to="/hazards" className="card-surface p-5 hover:border-blue-300 transition-colors space-y-2">
          <div className="flex items-center justify-between">
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Radio className="w-5 h-5" />
            </span>
            <span className="text-xs font-bold text-blue-600">Live Alerts →</span>
          </div>
          <h3 className="text-sm font-bold text-slate-900">3. Real-Time Road Hazard Alerts</h3>
          <p className="text-xs text-slate-600">
            Report & confirm open manholes, fallen trees, potholes, waterlogging, and traffic signal failures.
          </p>
        </Link>
      </div>

      {/* Nearby Lucknow Hospitals Preview + Locality Safety Analytics Link */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 card-surface p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Ambulance className="w-4 h-4 text-emerald-600" />
              Nearest Emergency Hospitals (from Hazratganj, Lucknow)
            </h2>
            <Link to="/emergency" className="text-xs font-semibold text-blue-600 hover:underline">
              All {hospitals.length} Hospitals →
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {hospitals.slice(0, 4).map((h) => (
              <div key={h.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 line-clamp-1">{h.name}</span>
                  <span className="text-[11px] font-bold text-emerald-700 shrink-0">{h.distanceKm.toFixed(1)} km</span>
                </div>
                <div className="text-[11px] text-slate-500">{h.locality} · {h.traumaLevel}</div>
                <div className="flex items-center justify-between pt-1 text-[11px]">
                  <a href={`tel:${h.phoneNumber.split('/')[0].replace(/[^0-9+]/g, '')}`} className="font-semibold text-slate-700 hover:underline">
                    {h.phoneNumber}
                  </a>
                  <a href={h.googleMapsDirectionsUrl} target="_blank" rel="noreferrer" className="font-semibold text-blue-600 hover:underline">
                    Directions →
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 card-surface p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-blue-600" />
              Locality-wise Safety Snapshot
            </h2>
            <Link to="/analytics" className="text-xs font-semibold text-blue-600 hover:underline">
              Full Analytics →
            </Link>
          </div>
          <div className="space-y-2">
            {(blackspotData?.localityStats || []).slice(0, 5).map((loc) => (
              <div key={loc.zoneCode} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs">
                <span className="font-semibold text-slate-800 truncate max-w-[180px]">{loc.locality}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 font-semibold">{loc.accidentCount} acc</span>
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">{loc.totalReports} total</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
