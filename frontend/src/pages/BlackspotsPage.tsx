import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertOctagon, Calendar, Info, MapPin, ShieldAlert } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiClient } from '../services/apiClient';
import { BlackspotResponse, CivicIssue, LUCKNOW_LOCALITIES } from '../types/citypulse';
import { CityMapCanvas } from '../components/CityMapCanvas';
import { PriorityBadge, StatusBadge } from '../components/Badges';

export const BlackspotsPage: React.FC = () => {
  const [data, setData] = useState<BlackspotResponse | null>(null);
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [locality, setLocality] = useState('');
  const [days, setDays] = useState<number>(0);
  const [riskLevel, setRiskLevel] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [blk, allIssues] = await Promise.all([
        apiClient.getBlackspots({
          locality: locality || undefined,
          days: days > 0 ? days : undefined,
          riskLevel: riskLevel || undefined,
        }),
        apiClient.listIssues(),
      ]);
      setData(blk);
      setIssues(allIssues.filter((i) => i.category === 'ROAD_ACCIDENT' || i.severity === 'CRITICAL' || i.severity === 'HIGH'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze blackspots.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [locality, days, riskLevel]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <AlertOctagon className="w-6 h-6 text-red-600" />
            Lucknow Accident Black Spot Identification
          </h1>
          <p className="text-sm text-slate-600">
            High-risk Lucknow intersections & road stretches scored from reported accidents, hazard frequency, and verified road conditions.
          </p>
        </div>
      </div>

      {/* Data Accuracy & Non-Official Certification Notice */}
      <div className="card-surface p-4 border-blue-200 bg-blue-50/50 flex items-start gap-2.5 text-xs text-slate-700">
        <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-slate-900">Data Provenance Notice:</span>{' '}
          {data?.disclaimer ||
            'Risk scores are computed from CityPulse citizen-reported, admin-verified, and labeled pilot records. They are advisory safety indicators and not official UP Police / MoRTH certified blackspot declarations.'}
        </div>
      </div>

      {/* Filters */}
      <div className="card-surface p-4 grid sm:grid-cols-3 gap-3">
        <select value={locality} onChange={(e) => setLocality(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value="">All Lucknow Localities</option>
          {LUCKNOW_LOCALITIES.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>

        <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value={0}>All Historical Dates</option>
          <option value={7}>Last 7 Days</option>
          <option value={30}>Last 30 Days</option>
          <option value={90}>Last 90 Days</option>
        </select>

        <select value={riskLevel} onChange={(e) => setRiskLevel(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value="">All Risk Levels</option>
          <option value="CRITICAL">CRITICAL Risk</option>
          <option value="HIGH">HIGH Risk</option>
          <option value="MEDIUM">MEDIUM Risk</option>
          <option value="LOW">LOW Risk</option>
        </select>
      </div>

      {error && <div className="card-surface p-4 bg-red-50 border-red-200 text-sm text-red-700">{error}</div>}

      {loading ? (
        <div className="card-surface p-10 text-center text-sm text-slate-500">Computing Lucknow blackspot clusters...</div>
      ) : !data ? null : (
        <>
          {/* Black Spot Map + Ranked List */}
          <div className="grid lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7">
              <CityMapCanvas
                issues={issues}
                blackspots={data.blackspots}
                selectedIssueId={selectedId}
                onSelectIssue={(i) => setSelectedId(i.id)}
                heightClass="h-[460px]"
              />
            </div>

            <div className="lg:col-span-5 card-surface p-4 space-y-3 max-h-[460px] overflow-y-auto">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase">
                <span>Identified High-Risk Stretches ({data.totalBlackspots})</span>
                <span className="text-[11px] font-normal text-slate-400">Advisory Score</span>
              </div>

              {data.blackspots.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No accident black spots match the selected locality, date, or risk filter.
                </div>
              ) : (
                data.blackspots.map((b) => (
                  <div
                    key={b.clusterId}
                    onClick={() => b.issueIds[0] && setSelectedId(b.issueIds[0])}
                    className="p-3.5 rounded-xl border border-slate-200 hover:border-red-300 cursor-pointer space-y-2 bg-white"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-slate-500">{b.clusterId}</span>
                      <PriorityBadge level={b.riskLevel} score={b.riskScore} />
                    </div>
                    <div className="text-sm font-bold text-slate-900">{b.stretchName}</div>
                    <div className="flex flex-wrap gap-2 text-[11px] text-slate-600">
                      <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 font-semibold">
                        Accidents: {b.accidentFrequency}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-orange-50 text-orange-700 font-semibold">
                        Severe Hazards: {b.verifiedHazardCount}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        Verified: {b.adminVerifiedCount} · Pilot: {b.pilotSampleCount}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Locality-wise Accident Analysis Chart */}
          <div className="card-surface p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-red-600" />
              Locality-wise Accident & Hazard Analysis (Lucknow)
            </h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.localityStats}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="locality" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" height={60} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="accidentCount" name="Reported Accidents" fill="#DC2626" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="criticalCount" name="Critical Hazards" fill="#F97316" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="totalReports" name="Total Safety Reports" fill="#2563EB" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Accident History Table */}
          <div className="card-surface p-5 space-y-3 overflow-x-auto">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              Lucknow Accident History
            </h2>
            {data.accidentHistory.length === 0 ? (
              <div className="text-xs text-slate-500 py-4">No accident history records in this filter.</div>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                    <th className="py-2.5 px-3">ID</th>
                    <th className="py-2.5 px-3">Incident</th>
                    <th className="py-2.5 px-3">Locality & Road</th>
                    <th className="py-2.5 px-3">Data Source</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.accidentHistory.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 px-3 font-mono text-xs font-bold text-red-700">{item.trackingCode}</td>
                      <td className="py-3 px-3">
                        <Link to={`/issues/${item.id}`} className="font-semibold text-slate-900 hover:text-blue-600">
                          {item.title}
                        </Link>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-red-500" />
                          {item.addressText || item.locality}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-xs font-semibold text-slate-700">{item.dataProvenance.replace('_', ' ')}</td>
                      <td className="py-3 px-3">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-500 whitespace-nowrap">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
};
