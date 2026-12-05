import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CheckCircle2, MapPin, Play, Wrench } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { CivicIssue } from '../types/citypulse';
import { CategoryPill, DemoBadge, PriorityBadge, StatusBadge } from '../components/Badges';

export const FieldWorkerDashboard: React.FC = () => {
  const [tasks, setTasks] = useState<CivicIssue[]>([]);
  const [notesById, setNotesById] = useState<Record<number, string>>({});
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

      {tasks.length === 0 ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">No active tasks currently assigned to your crew.</div>
      ) : (
        <div className="space-y-4">
          {tasks.map((task) => (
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
                </div>
                <PriorityBadge level={task.priorityLevel} score={task.priorityScore} />
              </div>

              <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">Resolution / Field Notes</label>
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

                <div className="flex items-end justify-end gap-2">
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
          ))}
        </div>
      )}
    </div>
  );
};
