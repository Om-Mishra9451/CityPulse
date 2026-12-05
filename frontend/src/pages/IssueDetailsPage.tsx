import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  Pencil,
  RotateCcw,
  ShieldAlert,
  ThumbsUp,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCivicIntelligence } from '../context/CivicIntelligenceContext';
import { apiClient } from '../services/apiClient';
import { isIssueOverdue } from '../services/accountabilityService';
import {
  CATEGORY_LABELS,
  CivicIssue,
  Department,
  IssueCategory,
  IssueStatus,
  SeverityLevel,
  STATUS_LABELS,
  UserSummary,
} from '../types/citypulse';
import { CategoryPill, DemoBadge, PriorityBadge, SeverityBadge, StatusBadge } from '../components/Badges';

const LIFECYCLE: IssueStatus[] = [
  'REPORTED',
  'AI_ANALYZED',
  'VERIFIED',
  'ASSIGNED',
  'IN_PROGRESS',
  'RESOLUTION_SUBMITTED',
  'CITIZEN_VERIFICATION',
  'RESOLVED',
];

export const IssueDetailsPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, lastIssueEvent } = useAuth();
  const {
    demoIssues,
    assignments,
    inspections,
    getVerificationForIssue,
    reopenComplaintWithEscalation,
    fileAccountabilityTicket,
    reviewVerificationDecision,
  } = useCivicIntelligence();
  const [issue, setIssue] = useState<CivicIssue | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [workers, setWorkers] = useState<UserSummary[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<number>(1);
  const [selectedWorkerId, setSelectedWorkerId] = useState<string | number>('');
  const [assignNotes, setAssignNotes] = useState('');
  const [verifyFeedback, setVerifyFeedback] = useState('');
  const [correctCat, setCorrectCat] = useState<IssueCategory>('POTHOLE');
  const [correctSev, setCorrectSev] = useState<SeverityLevel>('HIGH');
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editCat, setEditCat] = useState<IssueCategory>('POTHOLE');
  const [editSev, setEditSev] = useState<SeverityLevel>('HIGH');
  const [editAffected, setEditAffected] = useState(50);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const issueId = Number(id);

  const load = async () => {
    try {
      let data: CivicIssue | undefined;
      try {
        data = await apiClient.getIssue(issueId);
      } catch {
        data = demoIssues.find((d) => d.id === issueId);
      }
      if (!data) {
        data = demoIssues.find((d) => d.id === issueId);
      }
      if (!data) {
        throw new Error('Complaint not found.');
      }
      setIssue(data);
      setCorrectCat(data.category);
      setCorrectSev(data.severity);
      setEditTitle(data.title);
      setEditDesc(data.description);
      setEditAddress(data.addressText || '');
      setEditCat(data.category);
      setEditSev(data.severity);
      setEditAffected(data.citizensAffectedEstimate || 25);
      if (data.departmentId) setSelectedDeptId(data.departmentId);
      if (user?.role === 'MUNICIPAL_AUTHORITY' || user?.role === 'SUPER_ADMIN') {
        const [depts, wrks] = await Promise.all([apiClient.listDepartments(), apiClient.listWorkers()]);
        setDepartments(depts);
        setWorkers(wrks);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load issue');
    }
  };

  useEffect(() => {
    load();
  }, [issueId, user?.role]);

  useEffect(() => {
    if (lastIssueEvent && lastIssueEvent.issueId === issueId) {
      load();
    }
  }, [lastIssueEvent?.receivedAt, issueId]);

  if (!issue) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 text-sm text-slate-500">
        {error ? <span className="text-rose-600">{error}</span> : 'Loading issue details...'}
      </div>
    );
  }

  const isAuthority = user?.role === 'MUNICIPAL_AUTHORITY' || user?.role === 'SUPER_ADMIN';
  const isOwnerEarlyStage =
    !!user &&
    (issue.reporterId === String(user.id) || issue.reporterDisplayLabel === `Citizen Sensor #${user.id}`) &&
    (issue.status === 'REPORTED' || issue.status === 'AI_ANALYZED');
  const canEdit =
    (isAuthority && (issue.status !== 'RESOLVED' || user?.role === 'SUPER_ADMIN')) || isOwnerEarlyStage;
  const canDelete = user?.role === 'SUPER_ADMIN' || isOwnerEarlyStage;
  const canVerify =
    user &&
    (issue.status === 'CITIZEN_VERIFICATION' || issue.status === 'RESOLUTION_SUBMITTED') &&
    (user.role === 'CITIZEN' || user.role === 'SUPER_ADMIN');

  const currentIdx = LIFECYCLE.indexOf(issue.status);

  const handleSupport = async () => {
    if (!user) return navigate('/auth');
    await apiClient.supportIssue(issue.id);
    setMessage('Added your community support vote. Priority score recalculated.');
    load();
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiClient.assignIssue(
        issue.id,
        selectedDeptId,
        selectedWorkerId || undefined,
        assignNotes
      );
      setMessage('Issue assigned and notifications dispatched.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assignment failed');
    }
  };

  const handleVerify = async (confirmed: boolean) => {
    setError('');
    try {
      await apiClient.verifyResolution(issue.id, confirmed, verifyFeedback);
      setMessage(confirmed ? 'Resolution verified and closed.' : 'Issue disputed and reopened for corrective work.');
      setVerifyFeedback('');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    }
  };

  const handleCorrectCategory = async () => {
    await apiClient.correctClassification(issue.id, correctCat, correctSev, 'Verified by municipal reviewer');
    setMessage('Classification updated and priority recalculated.');
    load();
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiClient.updateIssue(issue.id, {
        title: editTitle,
        description: editDesc,
        category: editCat,
        severity: editSev,
        addressText: editAddress,
        citizensAffectedEstimate: editAffected,
      });
      setEditing(false);
      setMessage('Report updated and priority score recalculated.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update report');
    }
  };

  const handleDeleteIssue = async () => {
    if (!window.confirm(`Withdraw / delete report ${issue.trackingCode}? This cannot be undone.`)) return;
    setError('');
    try {
      await apiClient.deleteIssue(issue.id);
      navigate('/map');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete report');
    }
  };

  const pb = issue.priorityBreakdown;
  const rg = getVerificationForIssue(issue.id);
  const asg = assignments.find((a) => a.issueId === String(issue.id));
  const issueInspections = inspections.filter((insp) => insp.issueId === String(issue.id));
  const overdue = isIssueOverdue(issue, asg);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/map" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900">
          <ArrowLeft className="w-4 h-4" />
          Back to City Map
        </Link>
        <div className="flex items-center gap-2">
          <DemoBadge isDemo={issue.isDemoData} />
          <span className="text-xs font-mono font-bold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-200">
            {issue.trackingCode}
          </span>
        </div>
      </div>

      {message && <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-800">{message}</div>}
      {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">{error}</div>}

      {/* Header Card */}
      <div className="card-surface p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <CategoryPill category={issue.category} />
              <SeverityBadge severity={issue.severity} />
              <StatusBadge status={issue.status} />
              {issue.reopenCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-700">
                  Reopened {issue.reopenCount}x
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{issue.title}</h1>
            <p className="text-sm text-slate-700 leading-relaxed">{issue.description}</p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <PriorityBadge level={issue.priorityLevel} score={issue.priorityScore} />
            <button
              type="button"
              onClick={handleSupport}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              <ThumbsUp className="w-3.5 h-3.5" />
              Support Report ({issue.supportCount})
            </button>
            {(canEdit || canDelete) && (
              <div className="flex items-center gap-2">
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setEditing((v) => !v)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    {editing ? 'Cancel Edit' : 'Edit Report'}
                  </button>
                )}
                {canDelete && (
                  <button
                    type="button"
                    onClick={handleDeleteIssue}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {editing && (
          <form onSubmit={handleSaveEdit} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="text-xs font-bold text-slate-900">Edit Report Details</div>
            <input
              required
              minLength={5}
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              placeholder="Title"
            />
            <textarea
              required
              minLength={10}
              rows={3}
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              placeholder="Description"
            />
            <div className="grid sm:grid-cols-4 gap-2.5">
              <select
                value={editCat}
                onChange={(e) => setEditCat(e.target.value as IssueCategory)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              >
                {(Object.keys(CATEGORY_LABELS) as IssueCategory[]).map((k) => (
                  <option key={k} value={k}>
                    {CATEGORY_LABELS[k]}
                  </option>
                ))}
              </select>
              <select
                value={editSev}
                onChange={(e) => setEditSev(e.target.value as SeverityLevel)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              >
                {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as SeverityLevel[]).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={50000}
                value={editAffected}
                onChange={(e) => setEditAffected(Number(e.target.value))}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                placeholder="Citizens affected"
              />
              <input
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                placeholder="Address"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700">
                Save Changes
              </button>
            </div>
          </form>
        )}

        <div className="grid sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 text-xs text-slate-600">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-teal-600 shrink-0" />
            <span>{issue.addressText || `${issue.latitude}, ${issue.longitude}`}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Wrench className="w-4 h-4 text-civic-600 shrink-0" />
            <span>
              {issue.departmentName || 'Pending Department Triage'}
              {issue.assignedWorkerName ? ` · ${issue.assignedWorkerName}` : ''}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Reporter: {issue.reporterDisplayLabel} (PII protected)</span>
          </div>
        </div>
      </div>

      {/* 8-Step Public Accountability Stepper */}
      <div className="card-surface p-6 space-y-3">
        <h2 className="text-sm font-bold text-slate-900">Transparent Issue Lifecycle</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {LIFECYCLE.map((step, idx) => {
            const reached = issue.status === 'RESOLVED' || (currentIdx >= 0 && idx <= currentIdx);
            const active = issue.status === step;
            return (
              <div
                key={step}
                className={`p-2.5 rounded-xl border text-center text-[11px] font-semibold ${
                  active
                    ? 'bg-teal-600 text-white border-teal-600'
                    : reached
                    ? 'bg-teal-50 text-teal-800 border-teal-200'
                    : 'bg-slate-50 text-slate-400 border-slate-200'
                }`}
              >
                {STATUS_LABELS[step]}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Explainable Priority + Evidence + History */}
        <div className="lg:col-span-7 space-y-6">
          {/* Explainable Priority Engine */}
          <div className="card-surface p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Explainable Priority Breakdown</h2>
              <span className="text-lg font-extrabold text-teal-700">{pb.totalScore.toFixed(1)} / 100</span>
            </div>
            <div className="space-y-2.5 text-xs">
              {[
                { label: 'Problem Severity', val: pb.severityScore, max: 30 },
                { label: 'Public Safety Risk', val: pb.safetyRiskScore, max: 20 },
                { label: `Citizens Affected (~${issue.citizensAffectedEstimate})`, val: pb.citizensAffectedScore, max: 15 },
                { label: 'Unresolved Duration', val: pb.durationScore, max: 15 },
                { label: `Sensitive Site Proximity (${pb.nearestSensitiveLandmark})`, val: pb.proximityScore, max: 12 },
                { label: `Supporting Reports (${issue.supportCount})`, val: pb.supportScore, max: 8 },
              ].map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>{row.label}</span>
                    <span className="font-mono">
                      {row.val.toFixed(1)} / {row.max}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-teal-600"
                      style={{ width: `${Math.min(100, (row.val / row.max) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Before & After Photos */}
          <div className="card-surface p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Photographic Evidence (Report / Before / After)</h2>
            {issue.images.length === 0 ? (
              <p className="text-xs text-slate-500">No photographic attachments uploaded for this demonstration ticket yet.</p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {issue.images.map((img) => (
                  <div key={img.id} className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                    <img src={img.url} alt={img.stage} className="w-full h-44 object-cover" />
                    <div className="px-3 py-1.5 text-xs font-semibold text-slate-700">{img.stage} Photo</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Audit / Status Timeline */}
          <div className="card-surface p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Status History</h2>
            <div className="space-y-3">
              {issue.history.map((h) => (
                <div key={h.id} className="flex items-start gap-3 text-xs border-l-2 border-teal-500 pl-3 py-0.5">
                  <div className="flex-1">
                    <div className="font-bold text-slate-900">
                      {STATUS_LABELS[h.toStatus]}{' '}
                      <span className="font-normal text-slate-500">by {h.changedByRole.replace('_', ' ')}</span>
                    </div>
                    {h.remarks && <div className="text-slate-600 mt-0.5">{h.remarks}</div>}
                    <div className="text-[11px] text-slate-400 mt-0.5">{new Date(h.createdAt).toLocaleString()}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Role Action Panels */}
        <div className="lg:col-span-5 space-y-5">
          {/* AI ReportGuard Verification Summary */}
          {rg && (
            <div className="card-surface p-5 space-y-2.5 border-indigo-200 bg-indigo-50/40">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">AI ReportGuard Verification</h2>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-white border border-indigo-200 text-indigo-800">
                  {rg.verificationStatus} ({rg.overallConfidence}%)
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <span className="text-slate-400 block">Authenticity</span>
                  <strong>{rg.authenticityStatus}</strong>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <span className="text-slate-400 block">GPS Consistency</span>
                  <strong>{rg.gpsConsistency}</strong>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <span className="text-slate-400 block">Duplicate Prob.</span>
                  <strong>{rg.duplicateProbability}%</strong>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <span className="text-slate-400 block">Spam Risk</span>
                  <strong>{rg.spamRisk}</strong>
                </div>
              </div>
              <p className="text-[11px] text-slate-700">{rg.explanation}</p>
              {isAuthority && rg.humanReviewStatus === 'Pending Review' && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void reviewVerificationDecision(String(issue.id), 'APPROVED_VERIFIED', 'Verified via issue detail panel.')}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                  >
                    Approve Genuine
                  </button>
                  <button
                    type="button"
                    onClick={() => void reviewVerificationDecision(String(issue.id), 'REJECTED_AFTER_REVIEW', 'Rejected after human inspection.')}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
                  >
                    Reject After Review
                  </button>
                </div>
              )}
            </div>
          )}

          {/* SLA / Overdue & Accountability Escalation Panel */}
          <div className={`card-surface p-5 space-y-2.5 ${overdue ? 'border-purple-300 bg-purple-50/40' : ''}`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-purple-600" />
                Accountability &amp; SLA Tracking
              </h2>
              {overdue && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-600 text-white">
                  OVERDUE SLA
                </span>
              )}
            </div>
            <div className="text-xs text-slate-600 space-y-1">
              <div>Department: <strong>{issue.departmentName || asg?.departmentName || 'Pending Assignment'}</strong></div>
              <div>Officer: <strong>{asg?.officerName || issue.assignedWorkerName || 'Unassigned'}</strong></div>
              {issueInspections.length > 0 && (
                <div>
                  Latest Field Inspection: <strong>{issueInspections[0].inspectionStatus}</strong> ({issueInspections[0].repairProgressPct}%) ·{' '}
                  {new Date(issueInspections[0].inspectedAt).toLocaleString('en-IN')}
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  await reopenComplaintWithEscalation(issue.id, 'Citizen reopened complaint for accountability audit.');
                  setMessage(`Complaint ${issue.trackingCode} reopened & escalated.`);
                  load();
                }}
                className="px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100 inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                Reopen Complaint
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ticket = await fileAccountabilityTicket({
                    linkedIssueId: String(issue.id),
                    linkedIssueTitle: issue.title,
                    failureCategory: overdue ? 'NO_ACTION_TAKEN' : 'POOR_QUALITY_REPAIR',
                    description: `Escalated ${issue.trackingCode} from Issue Details view.`,
                    evidenceNotes: 'Citizen escalated complaint for supervisory action review.',
                    departmentName: issue.departmentName || 'Lucknow Municipal Corporation (LMC)',
                    locality: issue.zoneName || 'Lucknow',
                  });
                  setMessage(`Accountability ticket ${ticket.id} created.`);
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 inline-flex items-center gap-1"
              >
                <ShieldAlert className="w-3 h-3" />
                Escalate Failure
              </button>
            </div>
          </div>

          {/* Citizen Verification Panel */}
          {canVerify && (
            <div className="card-surface p-5 border-teal-300 bg-teal-50/40 space-y-3">
              <h2 className="text-base font-bold text-teal-950 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600" />
                Citizen Verification Required
              </h2>
              <p className="text-xs text-teal-900">
                Inspect the field crew&apos;s resolution notes and photos. Confirm if fixed, or reopen if the issue persists.
              </p>
              <textarea
                rows={2}
                value={verifyFeedback}
                onChange={(e) => setVerifyFeedback(e.target.value)}
                placeholder="Share verification observations..."
                className="w-full px-3 py-2 rounded-xl border border-teal-200 bg-white text-xs"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleVerify(true)}
                  className="flex-1 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700"
                >
                  Confirm Resolved
                </button>
                <button
                  type="button"
                  onClick={() => handleVerify(false)}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 flex items-center justify-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Dispute & Reopen
                </button>
              </div>
            </div>
          )}

          {/* Authority Assignment & Classification Correction */}
          {isAuthority && (
            <>
              <form onSubmit={handleAssign} className="card-surface p-5 space-y-3">
                <h2 className="text-base font-bold text-slate-900">Assign Department & Field Crew</h2>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Municipal Department</label>
                  <select
                    value={selectedDeptId}
                    onChange={(e) => setSelectedDeptId(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} (SLA {d.slaHours}h)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Field Worker</label>
                  <select
                    value={selectedWorkerId}
                    onChange={(e) => setSelectedWorkerId(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="">Unassigned (Department Queue)</option>
                    {workers.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  placeholder="Dispatch instructions for field crew..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                >
                  Assign Issue
                </button>
              </form>

              <div className="card-surface p-5 space-y-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                  Correct AI / Citizen Classification
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={correctCat}
                    onChange={(e) => setCorrectCat(e.target.value as IssueCategory)}
                    className="px-2.5 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  >
                    {(Object.keys(CATEGORY_LABELS) as IssueCategory[]).map((k) => (
                      <option key={k} value={k}>
                        {CATEGORY_LABELS[k]}
                      </option>
                    ))}
                  </select>
                  <select
                    value={correctSev}
                    onChange={(e) => setCorrectSev(e.target.value as SeverityLevel)}
                    className="px-2.5 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  >
                    {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as SeverityLevel[]).map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleCorrectCategory}
                  className="w-full py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  Save Classification Override
                </button>
              </div>
            </>
          )}

          {!isAuthority && !canVerify && (
            <div className="card-surface p-5 space-y-2 text-xs text-slate-600">
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-teal-600" />
                Governance Safeguard
              </div>
              <p>
                Citizens cannot assign field workers or mark their own complaints as officially resolved. Only assigned municipal crews can submit repair completion for citizen verification.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
