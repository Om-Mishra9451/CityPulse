import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CheckCircle2, ClipboardCheck, MapPin, Play, Wrench } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { useCivicIntelligence } from '../context/CivicIntelligenceContext';
import { CivicIssue } from '../types/citypulse';
import { CategoryPill, DemoBadge, PriorityBadge, StatusBadge } from '../components/Badges';

export const FieldWorkerDashboard: React.FC = () => {
  const { demoMode, demoIssues, inspections, logFieldInspection } = useCivicIntelligence();
  const [tasks, setTasks] = useState<CivicIssue[]>([]);
  const [notesById, setNotesById] = useState<Record<number, string>>({});
  const [progressById, setProgressById] = useState<Record<number, number>>({});
  const [feedback, setFeedback] = useState('');

  const load = async () => {
    const list = await apiClient.listWorkerAssigned();
    setTasks(list);
  };

  useEffect(() => {
    load();
  }, []);

  const handleStartWork = async (id: number) => {
    await apiClient.updateStatus(id, 'IN_PROGRESS', notesById[id] || 'Field crew arrived at coordinates and started repair.');
    setFeedback('Task moved to In Progress.');
    load();
  };

  const handleSubmitCompletion = async (id: number) => {
    await apiClient.updateStatus(
      id,
      'RESOLUTION_SUBMITTED',
      notesById[id] || 'Repair work completed. Submitted for citizen verification.'
    );
    setFeedback('Completion submitted! Citizen verification requested.');
    load();
  };

  const handlePhotoUpload = async (issueId: number, stage: 'BEFORE' | 'AFTER', e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      await apiClient.uploadEvidenceImage(issueId, stage, file, String(reader.result || ''));
      setFeedback(`Uploaded ${stage} evidence photo.`);
      load();
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2">
          <Wrench className="w-7 h-7 text-teal-600" />
          Field Worker Task Queue
        </h1>
        <p className="text-sm text-slate-600">
          Inspect assigned locations, capture before-and-after repair evidence, and submit resolutions for citizen verification.
        </p>
      </div>

      {feedback && <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-800">{feedback}</div>}

      {tasks.length === 0 && !demoMode ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">No active tasks currently assigned to your crew.</div>
      ) : (
        <div className="space-y-4">
          {(demoMode ? [...tasks, ...demoIssues.filter((d) => ['ASSIGNED', 'IN_PROGRESS', 'REOPENED'].includes(d.status) && !tasks.some((t) => t.id === d.id))] : tasks).map((task) => {
            const taskInspections = inspections.filter((insp) => insp.issueId === String(task.id));
            const latestInsp = taskInspections[0];
            const progress = progressById[task.id] ?? latestInsp?.repairProgressPct ?? (task.status === 'IN_PROGRESS' ? 50 : 15);
            return (
            <div key={task.id} className="card-surface p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono font-bold text-teal-700">{task.trackingCode}</span>
                    <DemoBadge isDemo={task.isDemoData} />
                    <CategoryPill category={task.category} />
                    <StatusBadge status={task.status} />
                  </div>
                  <Link to={`/issues/${task.id}`} className="text-lg font-bold text-slate-900 hover:text-teal-700 block">
                    {task.title}
                  </Link>
                  <p className="text-xs text-slate-600">{task.description}</p>
                  <div className="text-xs text-slate-500 flex items-center gap-1.5 pt-1">
                    <MapPin className="w-3.5 h-3.5 text-teal-600" />
                    <span>
                      {task.addressText} ({task.latitude.toFixed(4)}, {task.longitude.toFixed(4)})
                    </span>
                  </div>
                  {latestInsp && (
                    <div className="text-[11px] text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-lg px-2.5 py-1.5 mt-1 inline-flex items-center gap-1.5">
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      Last Inspection: <strong>{latestInsp.inspectionStatus}</strong> ({latestInsp.repairProgressPct}%) ·{' '}
                      {new Date(latestInsp.inspectedAt).toLocaleString('en-IN')}
                    </div>
                  )}
                </div>
                <PriorityBadge level={task.priorityLevel} score={task.priorityScore} />
              </div>

              <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-slate-700">Resolution / Inspection Findings</label>
                    <span className="text-[11px] font-semibold text-teal-700">Progress: {progress}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={progress}
                    onChange={(e) => setProgressById((prev) => ({ ...prev, [task.id]: Number(e.target.value) }))}
                    className="w-full accent-teal-600"
                  />
                  <input
                    value={notesById[task.id] || ''}
                    onChange={(e) => setNotesById((prev) => ({ ...prev, [task.id]: e.target.value }))}
                    placeholder="e.g., Hot-mix asphalt compacted, drainage cleared..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                  <div className="flex flex-wrap gap-2">
                    <label className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer inline-flex items-center gap-1">
                      <Camera className="w-3.5 h-3.5" />
                      Upload Before Photo
                      <input type="file" accept="image/*" onChange={(e) => handlePhotoUpload(task.id, 'BEFORE', e)} className="hidden" />
                    </label>
                    <label className="px-3 py-1.5 rounded-lg border border-teal-300 bg-teal-50 text-xs font-semibold text-teal-800 hover:bg-teal-100 cursor-pointer inline-flex items-center gap-1">
                      <Camera className="w-3.5 h-3.5" />
                      Upload Completion Photo
                      <input type="file" accept="image/*" onChange={(e) => handlePhotoUpload(task.id, 'AFTER', e)} className="hidden" />
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-end justify-end gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await logFieldInspection({
                        issueId: task.id,
                        issueTitle: task.title,
                        locality: task.zoneName || 'Lucknow',
                        inspectionStatus: progress >= 100 ? 'COMPLETED' : 'IN_PROGRESS',
                        findings: notesById[task.id] || `Field inspection logged (${progress}% completion).`,
                        repairProgressPct: progress,
                      });
                      setFeedback(`Logged inspection timestamp & ${progress}% progress for ${task.trackingCode}.`);
                    }}
                    className="px-3 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-800 text-xs font-semibold hover:bg-indigo-100 inline-flex items-center gap-1.5"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    Log Inspection
                  </button>
                  {(task.status === 'ASSIGNED' || task.status === 'REOPENED') && (
                    <button
                      type="button"
                      onClick={() => handleStartWork(task.id)}
                      className="px-4 py-2.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 inline-flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Start Work
                    </button>
                  )}
                  {task.status !== 'CITIZEN_VERIFICATION' && task.status !== 'RESOLVED' && (
                    <button
                      type="button"
                      onClick={() => handleSubmitCompletion(task.id)}
                      className="px-4 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Submit Resolution
                    </button>
                  )}
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {inspections.length > 0 && (
        <div className="card-surface p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Recent Field Inspection Audit Log ({inspections.length})</h2>
          <div className="space-y-2">
            {inspections.slice(0, 6).map((insp) => (
              <div key={insp.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-slate-900">{insp.issueTitle}</div>
                  <div className="text-slate-600">{insp.findings}</div>
                  <div className="text-[11px] text-slate-400">
                    {insp.workerName} · {insp.locality} · {new Date(insp.inspectedAt).toLocaleString('en-IN')}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full font-bold bg-white border border-slate-200 text-slate-800">
                  {insp.inspectionStatus} ({insp.repairProgressPct}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
