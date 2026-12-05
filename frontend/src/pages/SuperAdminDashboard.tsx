import React, { useEffect, useState } from 'react';
import { Globe2, Pencil, Shield, ShieldAlert, Trash2, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiClient } from '../services/apiClient';
import { useCivicIntelligence } from '../context/CivicIntelligenceContext';
import { AuditLogItem, CityZone, RoleName, UserSummary } from '../types/citypulse';

export const SuperAdminDashboard: React.FC = () => {
  const {
    demoMode,
    setDemoMode,
    verifications,
    scoreHistory,
    accountabilityTickets,
    reviewPenaltyAppeal,
  } = useCivicIntelligence();
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [zones, setZones] = useState<CityZone[]>([]);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [cityName, setCityName] = useState('Gurugram');
  const [stateName, setStateName] = useState('Haryana');
  const [zoneCode, setZoneCode] = useState('');
  const [zoneName, setZoneName] = useState('');
  const [centerLat, setCenterLat] = useState(28.455);
  const [centerLng, setCenterLng] = useState(77.072);
  const [editingZone, setEditingZone] = useState<CityZone | null>(null);

  const load = async () => {
    const [u, z, l] = await Promise.all([
      apiClient.listAdminUsers(),
      apiClient.listZones(),
      apiClient.listAuditLogs(),
    ]);
    setUsers(u);
    setZones(z);
    setLogs(l);
  };

  useEffect(() => {
    load();
  }, []);

  const handleRoleChange = async (id: string | number, role: RoleName, isActive: boolean) => {
    await apiClient.updateAdminUserRole(id, role, isActive);
    load();
  };

  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiClient.createZone({ cityName, stateName, zoneCode, name: zoneName, centerLat, centerLng, populationEstimate: 150000 });
    setZoneCode('');
    setZoneName('');
    load();
  };

  const handleUpdateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingZone) return;
    await apiClient.updateZone(editingZone.id, {
      cityName: editingZone.cityName,
      stateName: editingZone.stateName,
      name: editingZone.name,
      centerLat: editingZone.centerLat,
      centerLng: editingZone.centerLng,
      populationEstimate: editingZone.populationEstimate,
    });
    setEditingZone(null);
    load();
  };

  const handleDeleteZone = async (z: CityZone) => {
    if (!window.confirm(`Delete city zone ${z.zoneCode} (${z.name})?`)) return;
    await apiClient.deleteZone(z.id);
    load();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2">
          <Shield className="w-7 h-7 text-teal-600" />
          Super Admin Governance Console
        </h1>
        <p className="text-sm text-slate-600">Manage users, RBAC permissions, scalable Indian city zones, and immutable audit trails.</p>
      </div>

      {/* Users & Roles */}
      <div className="card-surface p-5 flex flex-wrap items-center justify-between gap-4 border-indigo-200 bg-indigo-50/40">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-indigo-600" />
            Civic Intelligence Governance &amp; Demo Mode Separation
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Toggle Demo Mode independently of production database rows. Pending appeals:{' '}
            <strong>{scoreHistory.filter((s) => s.appealStatus === 'PENDING_APPEAL').length}</strong> · Suspicious ReportGuard queue:{' '}
            <strong>{verifications.filter((v) => v.verificationStatus === 'Suspicious').length}</strong> · Open Accountability:{' '}
            <strong>{accountabilityTickets.filter((t) => t.status !== 'RESOLVED').length}</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDemoMode(!demoMode)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
              demoMode ? 'bg-amber-100 text-amber-950 border-amber-300' : 'bg-emerald-600 text-white border-emerald-600'
            }`}
          >
            {demoMode ? 'DEMO MODE: ON (Isolated)' : 'LIVE DATA ONLY'}
          </button>
          <Link to="/reportguard" className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-semibold hover:bg-slate-50">
            ReportGuard Queue
          </Link>
          <Link to="/trust-score" className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-semibold hover:bg-slate-50">
            Trust Appeals
          </Link>
          <Link to="/accountability" className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800">
            Accountability Audit
          </Link>
        </div>
      </div>

      {scoreHistory.some((s) => s.appealStatus === 'PENDING_APPEAL') && (
        <div className="card-surface p-5 space-y-3 border-amber-200 bg-amber-50/40">
          <h2 className="text-sm font-bold text-slate-900">Citizen Civic Trust Appeals Awaiting Review</h2>
          {scoreHistory
            .filter((s) => s.appealStatus === 'PENDING_APPEAL')
            .map((entry) => (
              <div key={entry.id} className="p-3 rounded-xl bg-white border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-slate-900">
                    {entry.userName} ({entry.delta} pts) — {entry.reason}
                  </div>
                  <div className="text-slate-600 mt-0.5">Citizen Appeal: {entry.appealNotes}</div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void reviewPenaltyAppeal(entry.id, 'APPROVED_REVERSAL', 'Penalty reversed after Super Admin review.')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                  >
                    Approve &amp; Reverse Penalty
                  </button>
                  <button
                    type="button"
                    onClick={() => void reviewPenaltyAppeal(entry.id, 'REJECTED', 'Penalty upheld after admin review.')}
                    className="px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 font-semibold hover:bg-rose-50"
                  >
                    Reject Appeal
                  </button>
                </div>
              </div>
            ))}
        </div>
      )}

      <div className="card-surface p-6 space-y-4 overflow-x-auto">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Users className="w-4 h-4 text-teal-600" />
          Users & Role Permissions
        </h2>
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
              <th className="py-2.5 px-3">Name</th>
              <th className="py-2.5 px-3">Masked Email</th>
              <th className="py-2.5 px-3">Role</th>
              <th className="py-2.5 px-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="py-3 px-3 font-semibold text-slate-900">{u.fullName}</td>
                <td className="py-3 px-3 font-mono text-xs text-slate-500">{u.emailMasked}</td>
                <td className="py-3 px-3">
                  <select
                    value={u.role}
                    onChange={(e) => handleRoleChange(u.id, e.target.value as RoleName, u.isActive)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                  >
                    <option value="CITIZEN">CITIZEN</option>
                    <option value="MUNICIPAL_AUTHORITY">MUNICIPAL_AUTHORITY</option>
                    <option value="FIELD_WORKER">FIELD_WORKER</option>
                    <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                  </select>
                </td>
                <td className="py-3 px-3">
                  <button
                    type="button"
                    onClick={() => handleRoleChange(u.id, u.role, !u.isActive)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      u.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {u.isActive ? 'Active' : 'Suspended'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* City Zones */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 card-surface p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Globe2 className="w-4 h-4 text-teal-600" />
            Configured City Zones (Multi-City Ready)
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {zones.map((z) => (
              <div key={z.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-mono font-bold text-teal-700">
                    {z.zoneCode} · {z.cityName}, {z.stateName}
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">{z.name}</div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Center: {z.centerLat.toFixed(4)}, {z.centerLng.toFixed(4)}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingZone({ ...z })}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                    title="Edit zone"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteZone(z)}
                    className="p-1.5 rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                    title="Delete zone"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={handleCreateZone} className="lg:col-span-5 card-surface p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Add New City / Ward Zone</h2>
          <div className="grid grid-cols-2 gap-2.5">
            <input value={cityName} onChange={(e) => setCityName(e.target.value)} placeholder="City (e.g., Noida)" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" required />
            <input value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="State" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" required />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <input value={zoneCode} onChange={(e) => setZoneCode(e.target.value)} placeholder="Zone Code (GGN-Z7)" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" required />
            <input value={zoneName} onChange={(e) => setZoneName(e.target.value)} placeholder="Ward / Sector Name" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" required />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <input type="number" step="0.0001" value={centerLat} onChange={(e) => setCenterLat(Number(e.target.value))} className="px-3 py-2 rounded-xl border border-slate-300 text-sm" required />
            <input type="number" step="0.0001" value={centerLng} onChange={(e) => setCenterLng(Number(e.target.value))} className="px-3 py-2 rounded-xl border border-slate-300 text-sm" required />
          </div>
          <button type="submit" className="w-full py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700">
            Register City Zone
          </button>
        </form>
      </div>

      {/* Audit Logs */}
      {editingZone && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleUpdateZone} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Edit Zone ({editingZone.zoneCode})</h2>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                value={editingZone.cityName}
                onChange={(e) => setEditingZone({ ...editingZone, cityName: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                placeholder="City"
              />
              <input
                required
                value={editingZone.stateName}
                onChange={(e) => setEditingZone({ ...editingZone, stateName: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                placeholder="State"
              />
            </div>
            <input
              required
              value={editingZone.name}
              onChange={(e) => setEditingZone({ ...editingZone, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              placeholder="Ward / Sector Name"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                type="number"
                step="0.0001"
                value={editingZone.centerLat}
                onChange={(e) => setEditingZone({ ...editingZone, centerLat: Number(e.target.value) })}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <input
                required
                type="number"
                step="0.0001"
                value={editingZone.centerLng}
                onChange={(e) => setEditingZone({ ...editingZone, centerLng: Number(e.target.value) })}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingZone(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700">
                Save Zone
              </button>
            </div>
          </form>
        </div>
      )}
      <div className="card-surface p-6 space-y-3 overflow-x-auto">
        <h2 className="text-base font-bold text-slate-900">Immutable Audit Logs</h2>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 uppercase">
              <th className="py-2 px-3">Timestamp</th>
              <th className="py-2 px-3">Actor & Role</th>
              <th className="py-2 px-3">Action</th>
              <th className="py-2 px-3">Target</th>
              <th className="py-2 px-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</td>
                <td className="py-2.5 px-3 font-medium text-slate-800">
                  {l.actorName} ({l.actorRole})
                </td>
                <td className="py-2.5 px-3 font-mono font-semibold text-teal-700">{l.action}</td>
                <td className="py-2.5 px-3">
                  {l.entityType} #{l.entityId}
                </td>
                <td className="py-2.5 px-3 font-mono text-slate-500">{l.detailsJson}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
