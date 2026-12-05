import React, { useEffect, useState } from 'react';
import { Building2, Clock, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/apiClient';
import { AnalyticsSummary, Department, UserSummary } from '../types/citypulse';

export const DepartmentManagementPage: React.FC = () => {
  const { user } = useAuth();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [workers, setWorkers] = useState<UserSummary[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [slaHours, setSlaHours] = useState(24);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = async () => {
    const [depts, wrks, anal] = await Promise.all([
      apiClient.listDepartments(),
      apiClient.listWorkers(),
      apiClient.getAnalytics(),
    ]);
    setDepartments(depts);
    setWorkers(wrks);
    setAnalytics(anal);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiClient.createDepartment({ code, name, contactEmail, slaHours });
      setCode('');
      setName('');
      setContactEmail('');
      setMessage('Department created.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create department');
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDept) return;
    setError('');
    try {
      await apiClient.updateDepartment(editingDept.id, {
        name: editingDept.name,
        contactEmail: editingDept.contactEmail,
        slaHours: editingDept.slaHours,
        isActive: editingDept.isActive,
      });
      setEditingDept(null);
      setMessage('Department updated.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update department');
    }
  };

  const handleDelete = async (dept: Department) => {
    if (!window.confirm(`Delete department ${dept.code} (${dept.name})?`)) return;
    setError('');
    try {
      await apiClient.deleteDepartment(dept.id);
      setMessage('Department deleted.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete department');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2">
          <Building2 className="w-7 h-7 text-teal-600" />
          Municipal Departments & SLAs
        </h1>
        <p className="text-sm text-slate-600">Monitor departmental resolution rates, SLA thresholds, and assigned ground crews.</p>
      </div>

      {message && <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-800">{message}</div>}
      {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">{error}</div>}

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {departments.map((dept) => {
          const perf = analytics?.departmentPerformance.find((p) => p.departmentId === dept.id);
          const deptWorkers = workers.filter((w) => w.departmentId === dept.id);
          return (
            <div key={dept.id} className="card-surface p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-teal-700 bg-teal-50 px-2.5 py-0.5 rounded-md">
                  {dept.code}
                </span>
                <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  SLA {dept.slaHours}h
                </span>
              </div>
              <h2 className="text-base font-bold text-slate-900">{dept.name}</h2>
              <div className="text-xs text-slate-500">{dept.contactEmail}</div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-[11px] text-slate-500">Assigned</div>
                  <div className="text-sm font-bold text-slate-900">{perf?.assignedCount ?? 0}</div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-[11px] text-slate-500">Resolved</div>
                  <div className="text-sm font-bold text-teal-700">{perf?.resolvedCount ?? 0}</div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-[11px] text-slate-500">Rate</div>
                  <div className="text-sm font-bold text-civic-600">{perf?.resolutionRatePercent ?? 0}%</div>
                </div>
              </div>
              <div className="text-xs text-slate-600 flex items-center justify-between gap-1.5 pt-1">
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <span>{deptWorkers.length} active field crew(s)</span>
                </span>
                {user?.role === 'SUPER_ADMIN' && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditingDept({ ...dept })}
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                      title="Edit department"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(dept)}
                      className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                      title="Delete department"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {editingDept && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleUpdate} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Edit Department ({editingDept.code})</h2>
            <input
              required
              value={editingDept.name}
              onChange={(e) => setEditingDept({ ...editingDept, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              placeholder="Department Name"
            />
            <input
              required
              type="email"
              value={editingDept.contactEmail}
              onChange={(e) => setEditingDept({ ...editingDept, contactEmail: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              placeholder="Contact Email"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                type="number"
                min={1}
                max={720}
                value={editingDept.slaHours}
                onChange={(e) => setEditingDept({ ...editingDept, slaHours: Number(e.target.value) })}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                placeholder="SLA Hours"
              />
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 px-3 py-2 rounded-xl border border-slate-200">
                <input
                  type="checkbox"
                  checked={editingDept.isActive}
                  onChange={(e) => setEditingDept({ ...editingDept, isActive: e.target.checked })}
                />
                Active
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingDept(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700">
                Save Department
              </button>
            </div>
          </form>
        </div>
      )}

      {user?.role === 'SUPER_ADMIN' && (
        <form onSubmit={handleCreate} className="card-surface p-6 space-y-4 max-w-2xl">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-teal-600" />
            Add Municipal Department
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Code (e.g., MCG-PARKS)"
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Department Name"
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              required
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="nodal.officer@citypulse.demo"
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              required
              type="number"
              min={1}
              value={slaHours}
              onChange={(e) => setSlaHours(Number(e.target.value))}
              placeholder="SLA Hours"
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700">
            Create Department
          </button>
        </form>
      )}
    </div>
  );
};
