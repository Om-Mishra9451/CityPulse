import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Crosshair,
  Info,
  LogIn,
  MapPin,
  Pencil,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Wrench,
} from 'lucide-react';
import { LucknowPotholeMap } from '../components/LucknowPotholeMap';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/apiClient';
import { isSupabaseConfigured, validateRoadImageFile } from '../services/supabaseClient';
import {
  LUCKNOW_LOCALITIES,
  PotholeRecord,
  PotholeSeverity,
  PotholeStatus,
} from '../types/citypulse';

const POTHOLE_STATUSES: PotholeStatus[] = ['Pending', 'Verified', 'In Progress', 'Resolved', 'Rejected'];
const POTHOLE_SEVERITIES: PotholeSeverity[] = ['Low', 'Medium', 'High', 'Critical'];

const SEVERITY_BADGE_CLASSES: Record<PotholeSeverity, string> = {
  Critical: 'bg-rose-900 text-white border-rose-950',
  High: 'bg-red-100 text-red-800 border-red-200',
  Medium: 'bg-orange-100 text-orange-800 border-orange-200',
  Low: 'bg-emerald-100 text-emerald-800 border-emerald-200',
};

const STATUS_BADGE_CLASSES: Record<PotholeStatus, string> = {
  Pending: 'bg-amber-100 text-amber-800 border-amber-200',
  Verified: 'bg-blue-100 text-blue-800 border-blue-200',
  'In Progress': 'bg-indigo-100 text-indigo-800 border-indigo-200',
  Resolved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Rejected: 'bg-slate-200 text-slate-700 border-slate-300',
};

const isWithinLucknowBounds = (lat: number, lng: number) =>
  lat >= 26.65 && lat <= 27.05 && lng >= 80.75 && lng <= 81.15;

export const PotholesPage: React.FC = () => {
  const { user, lastPotholeEvent } = useAuth();
  const canModerate = user?.role === 'SUPER_ADMIN' || user?.role === 'MUNICIPAL_AUTHORITY';

  const [allPotholes, setAllPotholes] = useState<PotholeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPothole, setSelectedPothole] = useState<PotholeRecord | null>(null);

  // Filter state
  const [localityFilter, setLocalityFilter] = useState<string>('');
  const [severityFilter, setSeverityFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [onlyMyReports, setOnlyMyReports] = useState(false);

  // Quick report form state
  const [showReportForm, setShowReportForm] = useState(false);
  const [pickMode, setPickMode] = useState(false);
  const [title, setTitle] = useState('');
  const [roadName, setRoadName] = useState('');
  const [locality, setLocality] = useState<string>('Gomti Nagar');
  const [severity, setSeverity] = useState<PotholeSeverity>('High');
  const [description, setDescription] = useState('');
  const [latitude, setLatitude] = useState('26.8548');
  const [longitude, setLongitude] = useState('81.0012');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Owner inline edit state (only own Pending complaints)
  const [editingOwned, setEditingOwned] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editRoadName, setEditRoadName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editSeverity, setEditSeverity] = useState<PotholeSeverity>('High');

  // Admin remarks
  const [adminRemarks, setAdminRemarks] = useState('');

  const loadPotholes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await apiClient.listPotholes();
      setAllPotholes(list);
      setSelectedPothole((prev) => {
        if (!prev) return list[0] ?? null;
        return list.find((item) => item.id === prev.id) ?? list[0] ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Lucknow pothole data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPotholes();
  }, [loadPotholes]);

  // Apply real-time Supabase / WebSocket updates without full reload
  useEffect(() => {
    if (!lastPotholeEvent) return;
    setAllPotholes((prev) => {
      if (lastPotholeEvent.event === 'CREATED' && lastPotholeEvent.pothole) {
        const incoming = lastPotholeEvent.pothole;
        if (prev.some((p) => p.id === incoming.id)) return prev;
        return [incoming, ...prev];
      }
      if (lastPotholeEvent.event === 'UPDATED' && lastPotholeEvent.pothole) {
        const updated = lastPotholeEvent.pothole;
        if (selectedPothole?.id === updated.id) setSelectedPothole(updated);
        return prev.map((p) => (p.id === updated.id ? updated : p));
      }
      if (lastPotholeEvent.event === 'DELETED' && lastPotholeEvent.id != null) {
        return prev.filter((p) => p.id !== lastPotholeEvent.id);
      }
      return prev;
    });
  }, [lastPotholeEvent]);

  const displayedPotholes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPotholes.filter((p) => {
      if (onlyMyReports && (!user || p.userId !== String(user.id))) return false;
      if (localityFilter && p.locality.toLowerCase() !== localityFilter.toLowerCase()) return false;
      if (severityFilter && p.severity !== severityFilter) return false;
      if (statusFilter && p.status !== statusFilter) return false;
      if (q) {
        const match =
          p.roadName.toLowerCase().includes(q) ||
          p.locality.toLowerCase().includes(q) ||
          p.title.toLowerCase().includes(q) ||
          (p.complaintCode || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [allPotholes, onlyMyReports, user, localityFilter, severityFilter, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const total = displayedPotholes.length;
    const highSeverity = displayedPotholes.filter(
      (p) => p.severity === 'High' || p.severity === 'Critical'
    ).length;
    const resolved = displayedPotholes.filter((p) => p.status === 'Resolved').length;
    const pendingRepairs = displayedPotholes.filter(
      (p) => p.status !== 'Resolved' && p.status !== 'Rejected'
    ).length;
    return { total, highSeverity, pendingRepairs, resolved };
  }, [displayedPotholes]);

  const isSelectedOwnerPending = Boolean(
    user &&
      selectedPothole &&
      !selectedPothole.isDemo &&
      selectedPothole.userId === String(user.id) &&
      selectedPothole.status === 'Pending'
  );

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setFormError('GPS geolocation is not supported in this browser.');
      return;
    }
    setFormError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        if (!isWithinLucknowBounds(lat, lng)) {
          setFormError(
            `GPS coordinates (${lat}, ${lng}) are outside Lucknow bounds. Please pick a location inside Lucknow.`
          );
          return;
        }
        setLatitude(String(lat));
        setLongitude(String(lng));
      },
      () => {
        setFormError('Unable to read GPS coordinates. Click directly on the Lucknow map instead.');
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    try {
      validateRoadImageFile(file);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Invalid photograph');
      e.target.value = '';
      return;
    }
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (isSupabaseConfigured && !user) {
      setFormError('Please sign in first to submit a pothole complaint and upload photographs.');
      return;
    }

    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!title.trim() || !roadName.trim()) {
      setFormError('Please provide both a pothole title and road name.');
      return;
    }
    if (description.trim().length < 6) {
      setFormError('Please provide a description of at least 6 characters.');
      return;
    }
    if (Number.isNaN(lat) || Number.isNaN(lng) || !isWithinLucknowBounds(lat, lng)) {
      setFormError('Coordinates must fall within Lucknow, Uttar Pradesh (26.65–27.05 N, 80.75–81.15 E).');
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiClient.createPothole(
        {
          title: title.trim(),
          roadName: roadName.trim(),
          locality,
          latitude: lat,
          longitude: lng,
          severity,
          description: description.trim(),
          imageUrl: null,
        },
        photoFile
      );
      setAllPotholes((prev) => (prev.some((p) => p.id === created.id) ? prev : [created, ...prev]));
      setSelectedPothole(created);
      setTitle('');
      setRoadName('');
      setDescription('');
      setPhotoFile(null);
      setPhotoPreview('');
      setShowReportForm(false);
      setPickMode(false);
      setActionMessage(
        `Complaint ${created.complaintCode || `#${created.id}`} submitted for ${created.locality}, Lucknow (Status: Pending verification).`
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to submit pothole report.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveOwnedEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPothole) return;
    try {
      const updated = await apiClient.updatePotholeDetails(selectedPothole.id, {
        title: editTitle,
        roadName: editRoadName,
        locality: selectedPothole.locality,
        latitude: selectedPothole.latitude,
        longitude: selectedPothole.longitude,
        severity: editSeverity,
        description: editDescription,
      });
      setAllPotholes((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setSelectedPothole(updated);
      setEditingOwned(false);
      setActionMessage(`Updated complaint ${updated.complaintCode || `#${updated.id}`}.`);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Unable to update complaint.');
    }
  };

  const handleStatusUpdate = async (id: number, status: PotholeStatus) => {
    try {
      const updated = await apiClient.updatePotholeStatus(id, status, adminRemarks.trim() || undefined);
      setAllPotholes((prev) => prev.map((p) => (p.id === id ? updated : p)));
      setSelectedPothole(updated);
      setAdminRemarks('');
      setActionMessage(`Complaint ${updated.complaintCode || `#${id}`} status updated to ${status}.`);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleDeletePothole = async (id: number) => {
    try {
      await apiClient.deletePothole(id);
      setAllPotholes((prev) => {
        const next = prev.filter((p) => p.id !== id);
        if (selectedPothole?.id === id) {
          setSelectedPothole(next[0] ?? null);
        }
        return next;
      });
      setActionMessage(`Removed pothole record #${id}.`);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Unable to remove record.');
    }
  };

  const clearFilters = () => {
    setLocalityFilter('');
    setSeverityFilter('');
    setStatusFilter('');
    setSearchQuery('');
    setOnlyMyReports(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold mb-2">
            <MapPin className="w-3.5 h-3.5" />
            Lucknow District • OpenStreetMap + {isSupabaseConfigured ? 'Supabase PostgreSQL & Storage' : 'Offline Mode'}
          </div>
          <h1 className="text-2xl font-bold text-navy-900">Lucknow Pothole Monitoring Map</h1>
          <p className="text-sm text-slate-600 mt-1">
            Independent GIS pothole tracker across Lucknow localities. Updates sync live without page refresh.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadPotholes}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setShowReportForm((v) => !v);
              setPickMode(false);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            {showReportForm ? 'Close Report Form' : 'Report a Pothole'}
          </button>
        </div>
      </div>

      {/* Transparency Banner */}
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-3 text-xs text-amber-900">
        <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">Verified vs Unverified &amp; Demo Data Notice:</span> Sample entries are clearly
          labeled <span className="font-bold">DEMO DATA</span> and are not real government records. Newly submitted citizen
          reports start as <span className="font-bold">Unverified (Pending)</span> until verified by authorized admins.
        </div>
      </div>

      {actionMessage && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 flex items-center justify-between text-xs font-medium text-blue-900">
          <span>{actionMessage}</span>
          <button type="button" onClick={() => setActionMessage(null)} className="underline ml-3">
            Dismiss
          </button>
        </div>
      )}

      {/* 4 Statistics Cards calculated from displayedPotholes */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wide">
            <span>Total Potholes</span>
            <MapPin className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-navy-900 mt-2" data-testid="stat-total-potholes">
            {stats.total}
          </p>
          <p className="text-xs text-slate-500 mt-1">In currently filtered view</p>
        </div>

        <div className="card-surface p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wide">
            <span>High / Critical Potholes</span>
            <AlertTriangle className="w-4 h-4 text-red-600" />
          </div>
          <p className="text-2xl font-bold text-red-600 mt-2" data-testid="stat-high-potholes">
            {stats.highSeverity}
          </p>
          <p className="text-xs text-slate-500 mt-1">Urgent structural craters</p>
        </div>

        <div className="card-surface p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wide">
            <span>Active / Pending</span>
            <Clock className="w-4 h-4 text-orange-600" />
          </div>
          <p className="text-2xl font-bold text-orange-600 mt-2" data-testid="stat-pending-potholes">
            {stats.pendingRepairs}
          </p>
          <p className="text-xs text-slate-500 mt-1">Pending, Verified &amp; In Progress</p>
        </div>

        <div className="card-surface p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wide">
            <span>Resolved Potholes</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-600 mt-2" data-testid="stat-resolved-potholes">
            {stats.resolved}
          </p>
          <p className="text-xs text-slate-500 mt-1">Patched &amp; closed spots</p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="card-surface p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search complaint ID, road name, or locality..."
              aria-label="Search road name or locality"
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <select
            value={localityFilter}
            onChange={(e) => setLocalityFilter(e.target.value)}
            aria-label="Filter by locality"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="">All Lucknow Localities</option>
            {LUCKNOW_LOCALITIES.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            aria-label="Filter by severity"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="">All Severities</option>
            {POTHOLE_SEVERITIES.map((sev) => (
              <option key={sev} value={sev}>
                {sev} Severity
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by repair status"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="">All Statuses</option>
              {POTHOLE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            {(localityFilter || severityFilter || statusFilter || searchQuery || onlyMyReports) && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-3 py-2 text-xs font-semibold text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 shrink-0"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {user && (
          <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs">
            <label className="inline-flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyMyReports}
                onChange={(e) => setOnlyMyReports(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              Show only my submitted pothole complaints
            </label>
            <Link to="/my-reports" className="text-blue-600 font-semibold hover:underline">
              Open My Complaints Tracker →
            </Link>
          </div>
        )}
      </div>

      {/* Inline Submit Pothole Form */}
      {showReportForm && (
        <form onSubmit={handleReportSubmit} className="card-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-navy-900">Submit New Lucknow Pothole Complaint</h2>
              <p className="text-xs text-slate-500">
                Real citizen submissions are stored in Supabase PostgreSQL + Storage and marked Unverified until reviewed.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleUseGps}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Crosshair className="w-3.5 h-3.5 text-blue-600" />
                Use My GPS
              </button>
              <button
                type="button"
                onClick={() => setPickMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                  pickMode
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                {pickMode ? 'Picking on Map...' : 'Pick on Map'}
              </button>
            </div>
          </div>

          {isSupabaseConfigured && !user && (
            <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-900">
              <span>
                Please sign in so your complaint is linked to your account (`user_id`) and protected against unauthorized edits.
              </span>
              <Link
                to="/auth"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In / Register
              </Link>
            </div>
          )}

          {formError && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Complaint Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Deep crater near Saharaganj crossing"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Road Name *</label>
              <input
                type="text"
                required
                value={roadName}
                onChange={(e) => setRoadName(e.target.value)}
                placeholder="e.g., Shahnajaf Road"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Locality *</label>
                <select
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {LUCKNOW_LOCALITIES.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Severity *</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as PotholeSeverity)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {POTHOLE_SEVERITIES.map((sev) => (
                    <option key={sev} value={sev}>
                      {sev}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Latitude (Lucknow) *</label>
              <input
                type="number"
                step="0.000001"
                required
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Longitude (Lucknow) *</label>
              <input
                type="number"
                step="0.000001"
                required
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Upload Photograph (JPEG/PNG/WebP, max 5 MB)
              </label>
              <div className="flex items-center gap-2">
                <label className="cursor-pointer w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold hover:bg-slate-50 inline-flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-700 truncate">
                    <Camera className="w-4 h-4 text-blue-600 shrink-0" />
                    {photoFile ? photoFile.name : 'Choose pothole photograph...'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                {photoFile && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoFile(null);
                      setPhotoPreview('');
                    }}
                    className="text-xs text-red-600 font-semibold hover:underline shrink-0"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          {photoPreview && (
            <div className="flex items-center gap-3">
              <img
                src={photoPreview}
                alt="Selected pothole preview"
                className="h-20 w-32 object-cover rounded-lg border border-slate-200"
              />
              <span className="text-xs text-slate-500">
                Validated image ready for Supabase Storage upload (`road-report-images`).
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description *</label>
            <textarea
              rows={2}
              required
              minLength={6}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe pothole depth, lane position, waterlogging risk, or nearby landmark..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowReportForm(false);
                setPickMode(false);
              }}
              className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50"
            >
              {submitting ? 'Uploading & Submitting...' : 'Submit Pothole Complaint'}
            </button>
          </div>
        </form>
      )}

      {/* Loading / Error / Empty / Main Map + Side Panel */}
      {loading ? (
        <div className="card-surface p-12 text-center space-y-3">
          <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-600">Loading Lucknow pothole monitoring map...</p>
        </div>
      ) : error ? (
        <div className="card-surface p-8 text-center space-y-3 border-red-200 bg-red-50/40">
          <AlertTriangle className="w-8 h-8 text-red-600 mx-auto" />
          <p className="text-sm font-semibold text-red-800">{error}</p>
          <button
            type="button"
            onClick={loadPotholes}
            className="px-4 py-2 text-xs font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700"
          >
            Retry Loading Potholes
          </button>
        </div>
      ) : displayedPotholes.length === 0 ? (
        <div className="card-surface p-10 text-center space-y-3">
          <MapPin className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-base font-semibold text-navy-900">No pothole records match your filters</p>
          <p className="text-sm text-slate-500">
            Try clearing locality, severity, or status filters to view all Lucknow records.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="px-4 py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Show All Lucknow Potholes
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Interactive Map Column */}
          <div className="lg:col-span-8 space-y-3">
            <LucknowPotholeMap
              potholes={displayedPotholes}
              selectedPothole={selectedPothole}
              onSelectPothole={(p) => {
                setSelectedPothole(p);
                setEditingOwned(false);
              }}
              pickMode={pickMode}
              pickedCoords={
                pickMode && !Number.isNaN(Number(latitude)) && !Number.isNaN(Number(longitude))
                  ? { lat: Number(latitude), lng: Number(longitude) }
                  : null
              }
              onPickLocation={(lat, lng) => {
                setLatitude(String(lat));
                setLongitude(String(lng));
              }}
            />

            {/* Marker Color & Verification Legend */}
            <div className="card-surface px-4 py-3 flex flex-wrap items-center gap-4 text-xs text-slate-700">
              <span className="font-semibold text-navy-900">Map Legend:</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-rose-900 border border-white shadow-sm" />
                Critical
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-red-600 border border-white shadow-sm" />
                High
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-orange-600 border border-white shadow-sm" />
                Medium
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-emerald-600 border border-white shadow-sm" />
                Low
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full border-2 border-blue-700 bg-orange-500" />
                Verified Ring
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full border-2 border-dashed border-emerald-700 bg-emerald-50" />
                Resolved
              </span>
            </div>
          </div>

          {/* Clickable Side Panel + Quick List */}
          <div className="lg:col-span-4 space-y-4">
            {selectedPothole && (
              <div className="card-surface p-4 space-y-3" data-testid="pothole-detail-panel">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-xs font-bold text-slate-600">
                        {selectedPothole.complaintCode || `Pothole #${selectedPothole.id}`}
                      </span>
                      {selectedPothole.isDemo ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                          DEMO DATA
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold">
                          CITIZEN COMPLAINT
                        </span>
                      )}
                      {selectedPothole.status === 'Pending' ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold inline-flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3" /> Unverified
                        </span>
                      ) : selectedPothole.status !== 'Rejected' ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-semibold inline-flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" /> Verified Record
                        </span>
                      ) : null}
                    </div>
                    <h2 className="text-base font-bold text-navy-900 mt-1.5 leading-snug">
                      {selectedPothole.title}
                    </h2>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      SEVERITY_BADGE_CLASSES[selectedPothole.severity]
                    }`}
                  >
                    Severity: {selectedPothole.severity}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      STATUS_BADGE_CLASSES[selectedPothole.status]
                    }`}
                  >
                    Status: {selectedPothole.status}
                  </span>
                </div>

                <dl className="grid grid-cols-1 gap-2 text-xs bg-slate-50 rounded-xl p-3 border border-slate-100">
                  <div>
                    <dt className="text-slate-500 font-medium">Road Name</dt>
                    <dd className="text-navy-900 font-semibold">{selectedPothole.roadName}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 font-medium">Locality &amp; District</dt>
                    <dd className="text-navy-900 font-semibold">
                      {selectedPothole.locality}, {selectedPothole.district}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 font-medium">Coordinates</dt>
                    <dd className="font-mono text-slate-700">
                      {selectedPothole.latitude.toFixed(6)}, {selectedPothole.longitude.toFixed(6)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 font-medium">Submitted</dt>
                    <dd className="text-slate-700">
                      {new Date(selectedPothole.reportedAt).toLocaleString('en-IN')}
                    </dd>
                  </div>
                </dl>

                {selectedPothole.description && (
                  <p className="text-xs text-slate-700 leading-relaxed">{selectedPothole.description}</p>
                )}

                {selectedPothole.adminRemarks && (
                  <div className="rounded-lg bg-blue-50 border border-blue-200 p-2.5 text-xs text-blue-900">
                    <span className="font-semibold">Admin Review Note:</span> {selectedPothole.adminRemarks}
                  </div>
                )}

                {selectedPothole.imageUrl && (
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500 mb-1">Submitted Photograph</p>
                    <img
                      src={selectedPothole.imageUrl}
                      alt={selectedPothole.title}
                      className="w-full h-40 object-cover rounded-xl border border-slate-200"
                    />
                  </div>
                )}

                {/* Owner Controls (strictly for own unverified Pending report) */}
                {isSelectedOwnerPending && !canModerate && (
                  <div className="pt-2 border-t border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingOwned((v) => !v);
                          setEditTitle(selectedPothole.title);
                          setEditRoadName(selectedPothole.roadName);
                          setEditDescription(selectedPothole.description);
                          setEditSeverity(selectedPothole.severity);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        {editingOwned ? 'Cancel Edit' : 'Edit My Pending Report'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePothole(selectedPothole.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Withdraw
                      </button>
                    </div>

                    {editingOwned && (
                      <form onSubmit={handleSaveOwnedEdit} className="space-y-2 bg-slate-50 p-3 rounded-xl">
                        <input
                          required
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                          placeholder="Title"
                        />
                        <input
                          required
                          value={editRoadName}
                          onChange={(e) => setEditRoadName(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                          placeholder="Road Name"
                        />
                        <select
                          value={editSeverity}
                          onChange={(e) => setEditSeverity(e.target.value as PotholeSeverity)}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                        >
                          {POTHOLE_SEVERITIES.map((sev) => (
                            <option key={sev} value={sev}>
                              {sev}
                            </option>
                          ))}
                        </select>
                        <textarea
                          required
                          minLength={6}
                          rows={2}
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                        />
                        <button
                          type="submit"
                          className="w-full py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                        >
                          Save Changes
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {/* Authorized Admin Verification & Moderation */}
                {canModerate && (
                  <div className="pt-2 border-t border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1">
                        <Wrench className="w-3.5 h-3.5 text-blue-600" />
                        Admin Verification &amp; Status
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeletePothole(selectedPothole.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {selectedPothole.isDemo ? 'Remove Demo' : 'Delete'}
                      </button>
                    </div>
                    <input
                      type="text"
                      value={adminRemarks}
                      onChange={(e) => setAdminRemarks(e.target.value)}
                      placeholder="Optional admin remark (e.g., Inspected by ward team)..."
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      {POTHOLE_STATUSES.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleStatusUpdate(selectedPothole.id, st)}
                          disabled={selectedPothole.status === st}
                          className={`px-2 py-1.5 rounded-lg text-xs font-semibold border transition ${
                            selectedPothole.status === st
                              ? 'bg-blue-600 text-white border-blue-600'
                              : st === 'Rejected'
                              ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Filtered Potholes Directory List */}
            <div className="card-surface p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-navy-900">
                Lucknow Pothole Locations ({displayedPotholes.length})
              </h3>
              <div className="max-h-[300px] overflow-y-auto divide-y divide-slate-100 pr-1">
                {displayedPotholes.map((item) => {
                  const active = selectedPothole?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedPothole(item);
                        setEditingOwned(false);
                      }}
                      className={`w-full text-left py-2.5 px-2.5 rounded-lg transition flex items-start justify-between gap-2 ${
                        active ? 'bg-blue-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-navy-900 truncate">{item.roadName}</p>
                        <p className="text-[11px] text-slate-500">
                          {item.locality} • {item.complaintCode || `#${item.id}`}
                          {item.isDemo ? ' • DEMO DATA' : ''}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                            SEVERITY_BADGE_CLASSES[item.severity]
                          }`}
                        >
                          {item.severity}
                        </span>
                        <span className="text-[10px] font-medium text-slate-500">{item.status}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
