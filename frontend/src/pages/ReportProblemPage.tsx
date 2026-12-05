import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Camera, CheckCircle2, Cpu, LocateFixed, MapPin, ShieldAlert, ShieldCheck, ThumbsUp, UploadCloud } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCivicIntelligence } from '../context/CivicIntelligenceContext';
import { apiClient } from '../services/apiClient';
import { validateRoadImageFile } from '../services/supabaseClient';
import { runReportGuardVerification } from '../services/reportGuardService';
import { findNearestLucknowRoad, reverseGeocodeLucknow } from '../services/environmentalApiService';
import { ACCOUNTABILITY_FAILURE_LABELS } from '../services/accountabilityService';
import { AccountabilityFailureCategory, ComplaintClass, ReportGuardVerification } from '../types/civicIntelligence';
import {
  AiScanResult,
  CATEGORY_LABELS,
  CivicIssue,
  DuplicateCandidate,
  IssueCategory,
  ROAD_REPORT_CATEGORIES,
  SeverityLevel,
} from '../types/citypulse';
import { CityMapCanvas, isWithinLucknowBounds } from '../components/CityMapCanvas';

export const ReportProblemPage: React.FC = () => {
  const { user } = useAuth();
  const {
    demoIssues,
    demoMode,
    overpassRoads,
    currentUserTrustProfile,
    runAndRecordReportGuard,
    fileAccountabilityTicket,
  } = useCivicIntelligence();
  const navigate = useNavigate();

  const [complaintClass, setComplaintClass] = useState<ComplaintClass>('INFRASTRUCTURE');
  const [linkedIssueId, setLinkedIssueId] = useState<string>('');
  const [failureCategory, setFailureCategory] = useState<AccountabilityFailureCategory>('NO_ACTION_TAKEN');
  const [evidenceNotes, setEvidenceNotes] = useState('');
  const [targetDepartment, setTargetDepartment] = useState('Lucknow Municipal Corporation (LMC)');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<IssueCategory>('POTHOLE');
  const [severity, setSeverity] = useState<SeverityLevel>('HIGH');
  const [addressText, setAddressText] = useState('Hazratganj Crossing, Vidhan Sabha Marg, Lucknow');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({ lat: 26.8489, lng: 80.9425 });
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'requesting' | 'granted' | 'denied'>('idle');
  const [citizensAffected, setCitizensAffected] = useState(100);
  const [geocoding, setGeocoding] = useState(false);

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [scanning, setScanning] = useState(false);
  const [aiScan, setAiScan] = useState<AiScanResult | null>(null);
  const [aiConfirmed, setAiConfirmed] = useState<boolean | null>(null);
  const [reportGuardPreview, setReportGuardPreview] = useState<ReportGuardVerification | null>(null);

  const [existingIssues, setExistingIssues] = useState<CivicIssue[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateCandidate[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const allComparisonIssues = React.useMemo(() => {
    if (!demoMode) return existingIssues;
    const seen = new Set(existingIssues.map((i) => i.id));
    return [...existingIssues, ...demoIssues.filter((d) => !seen.has(d.id))];
  }, [existingIssues, demoIssues, demoMode]);

  const nearestRoadInfo = React.useMemo(
    () => findNearestLucknowRoad(coords.lat, coords.lng, overpassRoads),
    [coords.lat, coords.lng, overpassRoads]
  );

  useEffect(() => {
    apiClient.listIssues().then(setExistingIssues).catch(() => null);
  }, []);

  useEffect(() => {
    let active = true;
    runReportGuardVerification({
      issueId: 'draft',
      issueTitle: title || `${CATEGORY_LABELS[category]} draft`,
      description,
      reporterId: String(user?.id || 'guest'),
      reporterName: user?.fullName || 'Citizen',
      locality: nearestRoadInfo.road?.localityHint || 'Lucknow',
      category,
      latitude: coords.lat,
      longitude: coords.lng,
      file: photoFile,
      existingIssues: allComparisonIssues,
    })
      .then((res) => {
        if (active) setReportGuardPreview(res.verification);
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [coords.lat, coords.lng, category, photoFile, title, description, user, nearestRoadInfo.road?.localityHint, allComparisonIssues]);

  useEffect(() => {
    apiClient
      .checkDuplicates({
        latitude: coords.lat,
        longitude: coords.lng,
        category,
        description,
        perceptualHash: aiScan?.perceptual_hash,
      })
      .then(setDuplicates)
      .catch(() => setDuplicates([]));
  }, [coords.lat, coords.lng, category, aiScan?.perceptual_hash]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

    setScanning(true);
    setAiConfirmed(null);
    try {
      const scan = await apiClient.scanImage(file, `${title} ${description}`);
      setAiScan(scan);
      setCategory(scan.predicted_category);
      setSeverity(scan.predicted_severity);
      if (!description.trim()) {
        setDescription(scan.generated_description.replace('Suggested finding: ', '').replace('AI recommendation: ', ''));
      }
      if (!title.trim()) {
        setTitle(`${CATEGORY_LABELS[scan.predicted_category]} reported near ${addressText.split(',')[0]}`);
      }
    } finally {
      setScanning(false);
    }
  };

  const requestGpsLocation = () => {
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

  const handleSupportDuplicate = async (issueId: number) => {
    if (!user) {
      navigate('/auth');
      return;
    }
    await apiClient.supportIssue(issueId, 'Confirmed same issue from nearby location.');
    navigate(`/issues/${issueId}`);
  };

  const handleReverseGeocode = async () => {
    setGeocoding(true);
    try {
      const geo = await reverseGeocodeLucknow(coords.lat, coords.lng);
      setAddressText(geo.displayName);
    } finally {
      setGeocoding(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/auth');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      if (complaintClass === 'ACCOUNTABILITY') {
        if (!linkedIssueId && !evidenceNotes.trim()) {
          throw new Error('Please link a complaint or provide factual evidence details for accountability review.');
        }
        const linked = allComparisonIssues.find((i) => String(i.id) === linkedIssueId);
        await fileAccountabilityTicket({
          linkedIssueId: linkedIssueId || null,
          linkedIssueTitle: linked?.title || null,
          failureCategory,
          description,
          evidenceNotes,
          evidenceUrl: photoPreview || null,
          departmentName: targetDepartment,
          locality: linked?.zoneName || nearestRoadInfo.road?.localityHint || 'Lucknow',
        });
        navigate('/accountability');
        return;
      }

      const created = await apiClient.createIssue(
        {
          title,
          description,
          category,
          aiSuggestedCategory: aiScan?.predicted_category || null,
          severity,
          latitude: coords.lat,
          longitude: coords.lng,
          addressText,
          citizensAffectedEstimate: citizensAffected,
          aiGeneratedDescription: aiScan?.generated_description,
          aiConfidenceScore: aiScan?.confidence_score,
          perceptualHash: reportGuardPreview?.pHash || aiScan?.perceptual_hash,
        },
        photoPreview,
        photoFile
      );
      await runAndRecordReportGuard({
        issueId: String(created.id),
        issueTitle: created.title,
        description: created.description,
        reporterId: String(user.id),
        reporterName: user.fullName,
        locality: nearestRoadInfo.road?.localityHint || 'Lucknow',
        category: created.category,
        latitude: coords.lat,
        longitude: coords.lng,
        file: photoFile,
        existingIssues: allComparisonIssues,
      });
      navigate(`/issues/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Report a Civic Problem</h1>
        <p className="text-sm text-slate-600 mt-1">
          Upload a photograph for AI City Scanner assistance, capture GPS with your permission, and verify for nearby duplicates.
        </p>
      </div>

      {!user && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-amber-900 font-medium">
            Sign in or use a 1-click Demo Citizen account before submitting your report.
          </div>
          <Link to="/auth" className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700">
            Sign In / Demo Citizen →
          </Link>
        </div>
      )}

      {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">{error}</div>}

      {/* Complaint Type Selector: Infrastructure vs Accountability */}
      <div className="card-surface p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setComplaintClass('INFRASTRUCTURE')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-colors ${
              complaintClass === 'INFRASTRUCTURE'
                ? 'bg-teal-600 text-white border-teal-600'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            A. Infrastructure Road Complaint
          </button>
          <button
            type="button"
            onClick={() => setComplaintClass('ACCOUNTABILITY')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border inline-flex items-center gap-1.5 transition-colors ${
              complaintClass === 'ACCOUNTABILITY'
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            B. Authority Accountability / Escalation Complaint
          </button>
        </div>
        {currentUserTrustProfile && (
          <div className="text-xs text-slate-600">
            Civic Trust Score: <strong>{currentUserTrustProfile.civicTrustScore}/100</strong> ({currentUserTrustProfile.trustLevel})
            {currentUserTrustProfile.requiresAdditionalVerification && (
              <span className="ml-2 px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">
                Additional Verification Active
              </span>
            )}
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* 1. AI City Scanner Photo Upload */}
          <div className="card-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Camera className="w-4 h-4 text-teal-600" />
                1. Photograph & AI City Scanner
              </h2>
              <span className="text-[11px] font-medium text-slate-500">JPEG / PNG / WebP · max 10 MB</span>
            </div>

            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-teal-500 rounded-2xl p-6 cursor-pointer bg-slate-50/60 transition-colors">
              {photoPreview ? (
                <img src={photoPreview} alt="Civic issue preview" className="max-h-56 rounded-xl object-cover" />
              ) : (
                <div className="text-center space-y-2">
                  <UploadCloud className="w-8 h-8 text-teal-600 mx-auto" />
                  <div className="text-sm font-semibold text-slate-800">Tap to upload or capture civic photo</div>
                  <div className="text-xs text-slate-500">AI City Scanner will suggest category & severity</div>
                </div>
              )}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} className="hidden" />
            </label>

            {scanning && (
              <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs font-medium text-sky-800 flex items-center gap-2">
                <Cpu className="w-4 h-4 animate-pulse" />
                Running AI City Scanner computer vision inspection...
              </div>
            )}

            {aiScan && (
              <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                    <Cpu className="w-4 h-4 text-indigo-600" />
                    AI Recommendation (Unverified — {Math.round(aiScan.confidence_score * 100)}% confidence)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAiConfirmed(true)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                        aiConfirmed === true
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      Confirm AI Suggestion
                    </button>
                    <button
                      type="button"
                      onClick={() => setAiConfirmed(false)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                        aiConfirmed === false
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      Correct Manually
                    </button>
                  </div>
                </div>
                <p className="text-xs text-indigo-900">{aiScan.generated_description}</p>
                <p className="text-[11px] text-indigo-700 italic">{aiScan.disclaimer}</p>
              </div>
            )}
          </div>

          {/* 2. Issue Details */}
          <div className="card-surface p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              {complaintClass === 'ACCOUNTABILITY' ? '2. Authority Accountability Details' : '2. Problem Details'}
            </h2>

            {complaintClass === 'ACCOUNTABILITY' && (
              <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200 space-y-3">
                <p className="text-xs text-rose-900">
                  Accountability complaints are evidence-based reviews linked to unresolved SLA delays or faulty repairs. All submissions undergo independent moderation.
                </p>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Failure Category</label>
                    <select
                      value={failureCategory}
                      onChange={(e) => setFailureCategory(e.target.value as AccountabilityFailureCategory)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    >
                      {(Object.keys(ACCOUNTABILITY_FAILURE_LABELS) as AccountabilityFailureCategory[]).map((k) => (
                        <option key={k} value={k}>
                          {ACCOUNTABILITY_FAILURE_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Linked Infrastructure Complaint (Optional)</label>
                    <select
                      value={linkedIssueId}
                      onChange={(e) => setLinkedIssueId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    >
                      <option value="">Standalone Evidence-Backed Ticket</option>
                      {allComparisonIssues.slice(0, 20).map((item) => (
                        <option key={item.id} value={String(item.id)}>
                          {item.trackingCode} · {item.title.slice(0, 42)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Concerned Department</label>
                    <select
                      value={targetDepartment}
                      onChange={(e) => setTargetDepartment(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    >
                      <option>Lucknow Municipal Corporation (LMC)</option>
                      <option>PWD Lucknow</option>
                      <option>Lucknow Development Authority (LDA)</option>
                      <option>Lucknow Traffic &amp; Road Safety</option>
                      <option>Jal Kal &amp; Drainage Wing</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Factual Evidence Notes</label>
                    <input
                      value={evidenceNotes}
                      onChange={(e) => setEvidenceNotes(e.target.value)}
                      placeholder="Dates, photo proof summary, inspection observations..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Issue Title</label>
              <input
                required
                minLength={5}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Deep pothole near HUDA City Centre Metro Exit"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as IssueCategory)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {ROAD_REPORT_CATEGORIES.map((val) => (
                    <option key={val} value={val}>
                      {CATEGORY_LABELS[val]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Estimated Severity</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as SeverityLevel)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical (Immediate Hazard)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Est. Citizens Affected</label>
                <input
                  type="number"
                  min={1}
                  max={50000}
                  value={citizensAffected}
                  onChange={(e) => setCitizensAffected(Number(e.target.value) || 25)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <textarea
                required
                minLength={10}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe exact hazard, nearby landmark, and commuter/safety impact..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">Road Name & Locality</label>
                <button
                  type="button"
                  onClick={handleReverseGeocode}
                  disabled={geocoding}
                  className="text-[11px] font-semibold text-blue-600 hover:underline disabled:opacity-50"
                >
                  {geocoding ? 'Looking up Nominatim address...' : 'Auto-fill from Nominatim OSM'}
                </button>
              </div>
              <input
                value={addressText}
                onChange={(e) => setAddressText(e.target.value)}
                placeholder="e.g., Shaheed Path near Gomti Nagar, Lucknow"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              {nearestRoadInfo.road && (
                <div className="mt-1.5 text-[11px] text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-2.5 py-1.5">
                  OSM Overpass Road Match: <strong>{nearestRoadInfo.road.name}</strong> ({nearestRoadInfo.road.highwayType}, ~{nearestRoadInfo.distanceMeters}m from center)
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: GPS + Map Pin + Duplicate Detection */}
        <div className="lg:col-span-5 space-y-5">
          <div className="card-surface p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-teal-600" />
                3. Location Pin (Permission Required)
              </h2>
              <button
                type="button"
                onClick={requestGpsLocation}
                className="px-3 py-1.5 rounded-lg bg-civic-50 text-civic-600 text-xs font-semibold border border-sky-200 hover:bg-sky-100 flex items-center gap-1"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                Use My GPS
              </button>
            </div>

            {gpsStatus === 'granted' && (
              <div className="text-xs text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                GPS coordinates captured with your permission.
              </div>
            )}
            {gpsStatus === 'denied' && (
              <div className="text-xs text-amber-700">
                GPS permission unavailable or declined. Tap on the Lucknow map below to place your pin manually.
              </div>
            )}
            {!isWithinLucknowBounds(coords.lat, coords.lng) && (
              <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
                Coordinates appear outside Lucknow bounds. Please drop your pin on the Lucknow road map below.
              </div>
            )}

            <CityMapCanvas
              issues={existingIssues}
              pickerMode
              pickedCoords={coords}
              onPickCoords={setCoords}
              heightClass="h-64"
            />

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                <span className="text-slate-500">Latitude:</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{coords.lat}</span>
              </div>
              <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                <span className="text-slate-500">Longitude:</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{coords.lng}</span>
              </div>
            </div>
          </div>

          {/* AI ReportGuard Pre-Verification Summary */}
          {reportGuardPreview && complaintClass === 'INFRASTRUCTURE' && (
            <div className="card-surface p-5 space-y-2.5 border-indigo-200 bg-indigo-50/40">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-indigo-600" />
                  AI ReportGuard Verification Check
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-white border border-indigo-200 text-indigo-800">
                  {reportGuardPreview.verificationStatus} ({reportGuardPreview.overallConfidence}%)
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <span className="text-slate-400 block">Authenticity / EXIF</span>
                  <strong className="text-slate-800">{reportGuardPreview.authenticityStatus}</strong>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <span className="text-slate-400 block">GPS Consistency</span>
                  <strong className="text-slate-800">{reportGuardPreview.gpsConsistency}</strong>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <span className="text-slate-400 block">pHash + 30m Duplicate</span>
                  <strong className="text-slate-800">{reportGuardPreview.duplicateProbability}%</strong>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <span className="text-slate-400 block">Spam Risk</span>
                  <strong className="text-slate-800">{reportGuardPreview.spamRisk}</strong>
                </div>
              </div>
              <p className="text-[11px] text-slate-700">{reportGuardPreview.explanation}</p>
            </div>
          )}

          {/* Duplicate Detection */}
          <div className="card-surface p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Nearby Duplicate Check (within 250m)
            </h2>
            {duplicates.length === 0 ? (
              <p className="text-xs text-slate-500">
                No matching open reports found near this pin. Safe to submit as a distinct civic report.
              </p>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-amber-800 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
                  Possible matching report(s) detected nearby. Support an existing report if it is the same physical issue, or continue submitting if distinct.
                </p>
                {duplicates.map((dup) => (
                  <div key={dup.issueId} className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-teal-700">{dup.trackingCode}</span>
                      <span className="text-slate-500">{Math.round(dup.similarityScore * 100)}% match · {dup.distanceMeters}m</span>
                    </div>
                    <div className="text-xs font-bold text-slate-900">{dup.title}</div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-slate-500">{dup.reason}</span>
                      <button
                        type="button"
                        onClick={() => handleSupportDuplicate(dup.issueId)}
                        className="px-2.5 py-1 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 flex items-center gap-1"
                      >
                        <ThumbsUp className="w-3 h-3" />
                        Support ({dup.supportCount})
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-teal-600 text-white font-bold hover:bg-teal-700 disabled:opacity-50 transition-colors shadow-sm"
          >
            {submitting
              ? 'Submitting & Running ReportGuard...'
              : complaintClass === 'ACCOUNTABILITY'
                ? 'Submit Evidence-Based Accountability Complaint'
                : 'Submit Civic Report'}
          </button>
        </div>
      </form>
    </div>
  );
};
