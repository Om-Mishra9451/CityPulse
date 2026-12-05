import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Ambulance,
  CheckCircle2,
  Copy,
  LocateFixed,
  MapPin,
  Navigation,
  PhoneCall,
  Share2,
  ShieldAlert,
  UploadCloud,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/apiClient';
import { validateRoadImageFile } from '../services/supabaseClient';
import { CivicIssue, HospitalItem, SeverityLevel } from '../types/citypulse';
import { CityMapCanvas, isWithinLucknowBounds } from '../components/CityMapCanvas';
import { ProvenanceBadge, StatusBadge } from '../components/Badges';

const ACCIDENT_TYPES = [
  'Two-Wheeler Collision',
  'Multi-Vehicle Crash',
  'Pedestrian / Crossing Incident',
  'Heavy Vehicle / Truck Accident',
  'Road Obstruction / Skidding Crash',
  'Other Road Accident',
];

export const EmergencyAssistancePage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [coords, setCoords] = useState<{ lat: number; lng: number }>({ lat: 26.8489, lng: 80.9425 });
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'requesting' | 'granted' | 'denied'>('idle');
  const [hospitals, setHospitals] = useState<HospitalItem[]>([]);
  const [loadingHospitals, setLoadingHospitals] = useState(true);
  const [accidents, setAccidents] = useState<CivicIssue[]>([]);

  const [accidentType, setAccidentType] = useState(ACCIDENT_TYPES[0]);
  const [severity, setSeverity] = useState<SeverityLevel>('CRITICAL');
  const [localityNote, setLocalityNote] = useState('Hazratganj Crossing, Lucknow');
  const [description, setDescription] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitReceipt, setSubmitReceipt] = useState<CivicIssue | null>(null);
  const [shareFeedback, setShareFeedback] = useState('');
  const [error, setError] = useState('');

  const loadSafetyData = async (lat: number, lng: number) => {
    setLoadingHospitals(true);
    try {
      const [hospRes, accList] = await Promise.all([
        apiClient.getHospitals(lat, lng),
        apiClient.listIssues({ category: 'ROAD_ACCIDENT' }),
      ]);
      setHospitals(hospRes.hospitals || []);
      setAccidents(accList.filter((i) => isWithinLucknowBounds(i.latitude, i.longitude)));
    } finally {
      setLoadingHospitals(false);
    }
  };

  useEffect(() => {
    loadSafetyData(coords.lat, coords.lng);
  }, [coords.lat, coords.lng]);

  const captureGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('denied');
      return;
    }
    setGpsStatus('requesting');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
        setGpsStatus('granted');
      },
      () => setGpsStatus('denied'),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const googleMapsPinUrl = `https://www.google.com/maps?q=${coords.lat},${coords.lng}`;
  const shareText = `Emergency Road Accident Location (Lucknow): ${coords.lat}, ${coords.lng} (${localityNote}). Map: ${googleMapsPinUrl}`;

  const handleCopyLocation = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setShareFeedback('Coordinates and Google Maps link copied for emergency contacts.');
    } catch {
      setShareFeedback('Copy failed — use the Share / WhatsApp button or copy coordinates below.');
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Lucknow Road Accident Location',
          text: shareText,
          url: googleMapsPinUrl,
        });
        return;
      } catch {
        // user cancelled share sheet
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      validateRoadImageFile(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid photograph');
      e.target.value = '';
      return;
    }
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSubmitAccident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/auth');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const created = await apiClient.createIssue(
        {
          title: `${accidentType} reported near ${localityNote}`,
          description: `[Accident Type: ${accidentType}] ${description}`.trim(),
          category: 'ROAD_ACCIDENT',
          severity,
          latitude: coords.lat,
          longitude: coords.lng,
          addressText: localityNote,
          citizensAffectedEstimate: severity === 'CRITICAL' ? 500 : 200,
        },
        photoPreview,
        photoFile
      );
      setSubmitReceipt(created);
      setDescription('');
      setPhotoFile(null);
      setPhotoPreview('');
      loadSafetyData(coords.lat, coords.lng);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save accident report.');
    } finally {
      setSubmitting(false);
    }
  };

  const outsideLucknow = !isWithinLucknowBounds(coords.lat, coords.lng);

  return (
    <div className="space-y-6">
      {/* Immediate 112 Helpline Banner — Never delayed */}
      <div className="rounded-2xl bg-red-600 text-white p-5 sm:p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider bg-white/15 px-2.5 py-0.5 rounded-full">
            <ShieldAlert className="w-3.5 h-3.5" />
            Lucknow Emergency Road Assistance
          </div>
          <h1 className="text-xl sm:text-2xl font-bold">Need Immediate Ambulance or Police Response?</h1>
          <p className="text-xs sm:text-sm text-red-100">
            Call India&apos;s unified emergency helpline <strong>112</strong> directly. Logging a report on this website records a hazard/accident ticket in CityPulse and does <strong>not</strong> automatically dispatch UP-112 ambulances or police.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="tel:112"
            className="px-5 py-3.5 rounded-xl bg-white text-red-700 font-extrabold text-sm sm:text-base hover:bg-red-50 inline-flex items-center gap-2 shadow-sm"
          >
            <PhoneCall className="w-5 h-5" />
            Call 112 Now
          </a>
          <a
            href="tel:108"
            className="px-4 py-3.5 rounded-xl bg-red-700 border border-red-400 text-white font-bold text-sm hover:bg-red-800 inline-flex items-center gap-1.5"
          >
            <Ambulance className="w-4 h-4" />
            108 Ambulance
          </a>
        </div>
      </div>

      {/* GPS Sharing + Map + Nearby Hospitals */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left: Report an Accident & GPS Controls */}
        <div className="lg:col-span-6 space-y-5">
          <div className="card-surface p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-red-600" />
                Accident GPS & Coordinate Sharing
              </h2>
              <button
                type="button"
                onClick={captureGps}
                className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 inline-flex items-center gap-1.5"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                {gpsStatus === 'requesting' ? 'Detecting...' : 'Detect My GPS'}
              </button>
            </div>

            {outsideLucknow && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                Your selected coordinates ({coords.lat}, {coords.lng}) appear outside Lucknow bounds. Tap on the Lucknow map below to pinpoint a Lucknow road location.
              </div>
            )}

            <CityMapCanvas
              issues={accidents}
              hospitals={hospitals}
              pickerMode
              pickedCoords={coords}
              onPickCoords={setCoords}
              heightClass="h-64"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <span className="text-slate-500">Pinned Coordinates:</span>{' '}
                <span className="font-mono font-bold text-slate-900">
                  {coords.lat}, {coords.lng}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyLocation}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Link
                </button>
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 inline-flex items-center gap-1"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share to Contacts
                </button>
              </div>
            </div>
            {shareFeedback && <div className="text-xs text-emerald-700 font-medium">{shareFeedback}</div>}
          </div>

          {/* Accident Report Form */}
          <form onSubmit={handleSubmitAccident} className="card-surface p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-600" />
              Report a Road Accident (Lucknow)
            </h2>

            {!user && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2">
                <span>Sign in (or 1-click Demo Citizen) to save an accident record to the database.</span>
                <Link to="/auth" className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold shrink-0">
                  Sign In
                </Link>
              </div>
            )}

            {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

            {submitReceipt && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Saved to CityPulse Database: {submitReceipt.trackingCode}
                </div>
                <p>
                  Current Status: <strong>{submitReceipt.status}</strong>. This logs the incident for Lucknow safety tracking and municipal review; it does <strong>not</strong> dispatch 112 emergency vehicles automatically.
                </p>
                <Link to={`/issues/${submitReceipt.id}`} className="font-semibold text-blue-700 hover:underline inline-block">
                  Track Accident Status →
                </Link>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Accident Type</label>
                <select
                  value={accidentType}
                  onChange={(e) => setAccidentType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {ACCIDENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Severity</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as SeverityLevel)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="CRITICAL">Critical (Injuries / Blocked Road)</option>
                  <option value="HIGH">High (Vehicle Damage / Hazard)</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Lucknow Road / Landmark</label>
              <input
                required
                value={localityNote}
                onChange={(e) => setLocalityNote(e.target.value)}
                placeholder="e.g., Shaheed Path near Lohia Hospital, Gomti Nagar"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Accident Description</label>
              <textarea
                required
                minLength={10}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe vehicles involved, lane blockage, and road hazard cause..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <label className="flex items-center justify-center gap-2 border border-dashed border-slate-300 rounded-xl p-3 cursor-pointer hover:border-blue-500 text-xs font-semibold text-slate-700 bg-slate-50">
              <UploadCloud className="w-4 h-4 text-blue-600" />
              {photoFile ? photoFile.name : 'Attach Scene Photograph (optional, JPEG/PNG/WebP)'}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} className="hidden" />
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-red-600 text-white text-sm font-bold hover:bg-red-700 disabled:opacity-50"
            >
              {submitting ? 'Saving Accident Report...' : 'Submit Accident Report to CityPulse'}
            </button>
          </form>
        </div>

        {/* Right: Nearby Lucknow Hospitals + Accident Report Status */}
        <div className="lg:col-span-6 space-y-5">
          <div className="card-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Ambulance className="w-5 h-5 text-emerald-600" />
                Nearby Hospitals & Trauma Centres (Lucknow)
              </h2>
              <span className="text-xs text-slate-500">Sorted by distance</span>
            </div>

            {loadingHospitals ? (
              <div className="text-xs text-slate-500 py-6 text-center">Calculating distances to Lucknow hospitals...</div>
            ) : (
              <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                {hospitals.map((h) => (
                  <div key={h.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-slate-900">{h.name}</div>
                        <div className="text-[11px] font-semibold text-emerald-700">{h.traumaLevel} · {h.locality}</div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-800 shrink-0">
                        {h.distanceKm.toFixed(1)} km
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">{h.address}</div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <a
                        href={`tel:${h.phoneNumber.split('/')[0].replace(/[^0-9+]/g, '')}`}
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1"
                      >
                        <PhoneCall className="w-3.5 h-3.5 text-emerald-600" />
                        {h.phoneNumber}
                      </a>
                      <a
                        href={h.googleMapsDirectionsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 inline-flex items-center gap-1"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        Navigate
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Accident Status Feed */}
          <div className="card-surface p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Accident Report Status Tracker</h2>
            {accidents.length === 0 ? (
              <div className="text-xs text-slate-500 py-4">No Lucknow accident reports recorded yet.</div>
            ) : (
              <div className="space-y-2.5">
                {accidents.map((acc) => (
                  <Link
                    key={acc.id}
                    to={`/issues/${acc.id}`}
                    className="block p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 transition-colors space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-red-700">{acc.trackingCode}</span>
                      <div className="flex items-center gap-1.5">
                        <ProvenanceBadge isDemo={acc.isDemoData} status={acc.status} />
                        <StatusBadge status={acc.status} />
                      </div>
                    </div>
                    <div className="text-sm font-semibold text-slate-900">{acc.title}</div>
                    <div className="text-xs text-slate-500">{acc.addressText || acc.zoneName}</div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
