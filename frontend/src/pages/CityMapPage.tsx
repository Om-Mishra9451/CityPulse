import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CloudRain, Filter, MapPin, Navigation, PlusCircle, Search } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { useWeatherSafety } from '../context/WeatherContext';
import { useCivicIntelligence } from '../context/CivicIntelligenceContext';
import {
  BlackspotCluster,
  CATEGORY_LABELS,
  CivicIssue,
  HospitalItem,
  IssueCategory,
  IssueStatus,
  LUCKNOW_LOCALITIES,
  ROAD_REPORT_CATEGORIES,
  SeverityLevel,
  STATUS_LABELS,
} from '../types/citypulse';
import { PredictedHazardMarker } from '../types/weatherSafety';
import { CityMapCanvas, isWithinLucknowBounds } from '../components/CityMapCanvas';
import { CategoryPill, PriorityBadge, ProvenanceBadge, StatusBadge } from '../components/Badges';

export const CityMapPage: React.FC = () => {
  const { globalSearch } = useAuth();
  const { predictedMarkers, demoMode, weather } = useWeatherSafety();
  const { demoIssues, overpassRoads, demoMode: civicDemoMode } = useCivicIntelligence();
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [hospitals, setHospitals] = useState<HospitalItem[]>([]);
  const [blackspots, setBlackspots] = useState<BlackspotCluster[]>([]);
  const [showHospitals, setShowHospitals] = useState(true);
  const [showWeatherOverlay, setShowWeatherOverlay] = useState(true);
  const [showRoadOverlay, setShowRoadOverlay] = useState(true);
  const [selectedPredicted, setSelectedPredicted] = useState<PredictedHazardMarker | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [locality, setLocality] = useState('');
  const [category, setCategory] = useState<string>('');
  const [severity, setSeverity] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const [dateWindow, setDateWindow] = useState<'ALL' | '24H' | '7D' | '30D' | '90D'>('ALL');
  const [search, setSearch] = useState('');

  useEffect(() => {
    Promise.all([apiClient.listIssues(), apiClient.getHospitals(), apiClient.getBlackspots()]).then(
      ([data, hospRes, blkRes]) => {
        const lko = data.filter((i) => isWithinLucknowBounds(i.latitude, i.longitude));
        setIssues(lko);
        setHospitals(hospRes.hospitals || []);
        setBlackspots(blkRes.blackspots || []);
        if (lko.length > 0) setSelectedId(lko[0].id);
      }
    );
  }, []);

  const effectiveSearch = (search || globalSearch).trim().toLowerCase();

  const mergedIssues = useMemo(() => {
    if (!civicDemoMode || demoIssues.length === 0) return issues;
    const seen = new Set(issues.map((i) => i.id));
    return [...issues, ...demoIssues.filter((d) => !seen.has(d.id))];
  }, [issues, demoIssues, civicDemoMode]);

  const filtered = useMemo(() => {
    const now = Date.now();
    return mergedIssues.filter((i) => {
      if (locality) {
        const lq = locality.toLowerCase();
        if (!(i.zoneName || '').toLowerCase().includes(lq) && !(i.addressText || '').toLowerCase().includes(lq)) {
          return false;
        }
      }
      if (category && i.category !== category) return false;
      if (severity && i.severity !== severity) return false;
      if (status && i.status !== status) return false;
      if (dateWindow !== 'ALL') {
        const ageHours = Math.abs(now - new Date(i.createdAt).getTime()) / 3600_000;
        if (dateWindow === '24H' && ageHours > 24) return false;
        if (dateWindow === '7D' && ageHours > 24 * 7) return false;
        if (dateWindow === '30D' && ageHours > 24 * 30) return false;
        if (dateWindow === '90D' && ageHours > 24 * 90) return false;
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
  }, [mergedIssues, locality, category, severity, status, dateWindow, effectiveSearch]);

  const selectedIssue = useMemo(
    () => filtered.find((i) => i.id === selectedId) || filtered[0] || null,
    [filtered, selectedId]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <MapPin className="w-6 h-6 text-blue-600" />
            Lucknow Road Safety & Hazard Map
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Interactive GIS map of Lucknow localities, reported road hazards, accident black spots, and trauma hospitals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowWeatherOverlay((v) => !v);
              setSelectedPredicted(null);
            }}
            className={`px-3 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 ${
              showWeatherOverlay ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            <CloudRain className="w-3.5 h-3.5" />
            {showWeatherOverlay
              ? `Weather Risk Overlay (${predictedMarkers.length})`
              : 'Show Weather Overlay'}
          </button>
          {showWeatherOverlay && demoMode && (
            <span className="px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold">
              DEMO DATA ({weather?.scenarioLabel})
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowRoadOverlay((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold border ${
              showRoadOverlay ? 'bg-teal-50 text-teal-800 border-teal-200' : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {showRoadOverlay ? `OSM Roads (${overpassRoads.length})` : 'Show OSM Roads'}
          </button>
          <button
            type="button"
            onClick={() => setShowHospitals((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold border ${
              showHospitals ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {showHospitals ? 'Hospitals Shown' : 'Show Hospitals'}
          </button>
          <Link
            to="/weather-safety"
            className="px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100"
          >
            Weather Safety Dashboard
          </Link>
          <Link
            to="/report"
            className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700 inline-flex items-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            Report Hazard
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="card-surface p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search road or ID..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <select value={locality} onChange={(e) => setLocality(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value="">All Lucknow Localities</option>
          {LUCKNOW_LOCALITIES.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value="">All Categories</option>
          {ROAD_REPORT_CATEGORIES.map((k: IssueCategory) => (
            <option key={k} value={k}>
              {CATEGORY_LABELS[k]}
            </option>
          ))}
        </select>
        <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value="">All Severities</option>
          {(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as SeverityLevel[]).map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value="">All Statuses</option>
          {(['REPORTED', 'UNDER_REVIEW', 'VERIFIED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'] as IssueStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <select
          value={dateWindow}
          onChange={(e) => setDateWindow(e.target.value as 'ALL' | '24H' | '7D' | '30D' | '90D')}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="ALL">All Dates</option>
          <option value="24H">Within 24 Hours</option>
          <option value="7D">Within 7 Days</option>
          <option value="30D">Within 30 Days</option>
          <option value="90D">Within 90 Days</option>
        </select>
      </div>

      {/* Map + Inspector + List */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          <CityMapCanvas
            issues={filtered}
            hospitals={showHospitals ? hospitals : []}
            blackspots={blackspots}
            predictedMarkers={showWeatherOverlay ? predictedMarkers : []}
            selectedPredictedMarkerId={selectedPredicted?.id || null}
            onSelectPredictedMarker={(m) => setSelectedPredicted(m)}
            weatherOverlayActive={showWeatherOverlay}
            overpassRoads={overpassRoads}
            showRoadOverlay={showRoadOverlay}
            selectedIssueId={selectedIssue?.id || null}
            onSelectIssue={(i) => {
              setSelectedPredicted(null);
              setSelectedId(i.id);
            }}
            heightClass="h-[540px]"
          />

          {selectedPredicted && (
            <div className="card-surface p-5 space-y-2.5 border-amber-200 bg-amber-50/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-amber-800">
                  {selectedPredicted.hazardType}
                </span>
                <div className="flex items-center gap-2">
                  {selectedPredicted.isDemoData && (
                    <span className="px-2 py-0.5 rounded bg-amber-200 text-amber-950 text-[10px] font-bold">
                      DEMO DATA
                    </span>
                  )}
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-white border border-slate-200 text-slate-800">
                    {selectedPredicted.riskLevel} RISK
                  </span>
                </div>
              </div>
              <h2 className="text-base font-bold text-slate-900">{selectedPredicted.areaName}</h2>
              <p className="text-xs text-slate-700">
                <strong>Weather Data:</strong> {selectedPredicted.weatherDataSummary}
              </p>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-2 border-t border-amber-200/70">
                <span><strong>Source:</strong> {selectedPredicted.source}</span>
                <span><strong>Status:</strong> {selectedPredicted.verificationStatus}</span>
                <span><strong>Timestamp:</strong> {selectedPredicted.predictionTimestampIst}</span>
              </div>
            </div>
          )}

          {selectedIssue && !selectedPredicted && (
            <div className="card-surface p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-blue-700">{selectedIssue.trackingCode}</span>
                  <ProvenanceBadge isDemo={selectedIssue.isDemoData} status={selectedIssue.status} />
                  <CategoryPill category={selectedIssue.category} />
                  <StatusBadge status={selectedIssue.status} />
                </div>
                <PriorityBadge level={selectedIssue.priorityLevel} score={selectedIssue.priorityScore} />
              </div>
              <h2 className="text-base font-bold text-slate-900">{selectedIssue.title}</h2>
              <p className="text-xs text-slate-600">{selectedIssue.description}</p>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                  {selectedIssue.addressText || selectedIssue.zoneName}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {new Date(selectedIssue.createdAt).toLocaleDateString()}
                </span>
                <div className="flex items-center gap-3">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${selectedIssue.latitude},${selectedIssue.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-slate-700 hover:underline inline-flex items-center gap-1"
                  >
                    <Navigation className="w-3.5 h-3.5 text-blue-600" />
                    Navigate
                  </a>
                  <Link to={`/issues/${selectedIssue.id}`} className="font-semibold text-blue-600 hover:underline">
                    View Details →
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 card-surface p-4 space-y-3 max-h-[680px] overflow-y-auto">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
            <span className="flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" />
              {filtered.length} Lucknow Reports
            </span>
          </div>
          {filtered.length === 0 ? (
            <div className="text-sm text-slate-500 py-8 text-center">No issues match the current filters.</div>
          ) : (
            filtered.map((issue) => (
              <div
                key={issue.id}
                onClick={() => setSelectedId(issue.id)}
                className={`p-3.5 rounded-xl border cursor-pointer transition-all space-y-2 ${
                  selectedIssue?.id === issue.id ? 'border-blue-500 bg-blue-50/40' : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-semibold text-slate-500">{issue.trackingCode}</span>
                  <PriorityBadge level={issue.priorityLevel} score={issue.priorityScore} />
                </div>
                <div className="text-sm font-bold text-slate-900">{issue.title}</div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <CategoryPill category={issue.category} />
                  <StatusBadge status={issue.status} />
                  <ProvenanceBadge isDemo={issue.isDemoData} status={issue.status} />
                </div>
                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-slate-500 truncate max-w-[165px]">{issue.zoneName}</span>
                  <Link
                    to={`/issues/${issue.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    Details →
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
