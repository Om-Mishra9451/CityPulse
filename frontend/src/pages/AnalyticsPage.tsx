import React, { useEffect, useState } from 'react';
import { BarChart3, Cpu, FileSpreadsheet } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiClient } from '../services/apiClient';
import { AnalyticsSummary, CATEGORY_LABELS } from '../types/citypulse';
import { DemoBadge } from '../components/Badges';

const PIE_COLORS = ['#2563EB', '#F97316', '#DC2626', '#16A34A', '#0EA5E9', '#6366F1', '#64748B'];

export const AnalyticsPage: React.FC = () => {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiClient
      .getAnalytics()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load analytics'));
  }, []);

  if (error) {
    return <div className="card-surface p-8 text-sm text-red-700 bg-red-50 border-red-200">{error}</div>;
  }

  if (!data) {
    return <div className="card-surface p-10 text-center text-sm text-slate-500">Loading Road Intelligence Analytics...</div>;
  }

  const catChart = data.categoryBreakdown.map((c) => ({
    name: CATEGORY_LABELS[c.category],
    value: c.count,
  }));

  const resolvedVsPending = [
    { name: 'Resolved', value: data.resolvedIssues, fill: '#16A34A' },
    { name: 'Pending', value: data.openIssues, fill: '#F97316' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-blue-600" />
            Road Intelligence & Analytics
          </h1>
          <p className="text-sm text-slate-600">
            Monthly reporting volume, category distribution, resolved vs pending ratio, locality accidents, and SLA turnaround.
          </p>
        </div>
        <DemoBadge isDemo={data.includesDemoData} />
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="card-surface p-4">
          <div className="text-xs text-slate-500">Total Reports</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{data.totalIssues}</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-xs text-slate-500">Pending Queue</div>
          <div className="text-2xl font-bold text-orange-600 mt-1">{data.openIssues}</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-xs text-slate-500">Resolved</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{data.resolvedIssues}</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-xs text-slate-500">Reported Accidents</div>
          <div className="text-2xl font-bold text-red-600 mt-1">{data.reportedAccidents}</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-xs text-slate-500">Avg Resolution Time</div>
          <div className="text-2xl font-bold text-blue-600 mt-1">{data.avgResolutionHours}h</div>
        </div>
      </div>

      {/* Monthly Trend + Resolved vs Pending */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 card-surface p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Issues Reported by Month</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.monthlyTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="reported" name="Reported" stroke="#2563EB" strokeWidth={2.5} />
                <Line type="monotone" dataKey="resolved" name="Resolved" stroke="#16A34A" strokeWidth={2.5} />
                <Line type="monotone" dataKey="accidents" name="Accidents" stroke="#DC2626" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 card-surface p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Resolved vs Pending Complaints ({data.resolutionRatePercent}% closure)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={resolvedVsPending} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={88} label>
                  {resolvedVsPending.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Issues by Category + Accidents by Locality */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 card-surface p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Issues by Category</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={catChart} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                  {catChart.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 card-surface p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Accidents & Total Issues by Locality</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.accidentsByLocality || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="locality" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" height={60} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="accidentCount" name="Accidents" fill="#DC2626" radius={[4, 4, 0, 0]} />
                <Bar dataKey="totalIssues" name="Total Road Issues" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Department Performance Scorecard */}
      <div className="card-surface p-5 space-y-4 overflow-x-auto">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-blue-600" />
          Department SLA & Resolution Scorecard
        </h2>
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
              <th className="py-2.5 px-3">Department</th>
              <th className="py-2.5 px-3">SLA Target</th>
              <th className="py-2.5 px-3">Assigned</th>
              <th className="py-2.5 px-3">Resolved</th>
              <th className="py-2.5 px-3">Avg Hours</th>
              <th className="py-2.5 px-3">Resolution %</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.departmentPerformance.map((d) => (
              <tr key={d.departmentId}>
                <td className="py-3 px-3 font-semibold text-slate-900">{d.name}</td>
                <td className="py-3 px-3 text-slate-600">{d.slaHours}h</td>
                <td className="py-3 px-3">{d.assignedCount}</td>
                <td className="py-3 px-3 text-emerald-700 font-semibold">{d.resolvedCount}</td>
                <td className="py-3 px-3">{d.avgResolutionHours}h</td>
                <td className="py-3 px-3 font-bold text-slate-900">{d.resolutionRatePercent}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* AI Generated Weekly City Report */}
      <div className="card-surface p-5 space-y-4 border-blue-200 bg-blue-50/40">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Cpu className="w-5 h-5 text-blue-600" />
            AI-Generated Weekly Road Intelligence Brief — {data.aiWeeklyReport.city}
          </h2>
          <span className="px-2.5 py-1 rounded-full bg-white border border-blue-200 text-[11px] font-semibold text-blue-700">
            AI Draft (Unverified — {data.aiWeeklyReport.isDemoData ? 'Pilot Metrics' : 'Live Metrics'})
          </span>
        </div>
        <p className="text-sm text-slate-800 leading-relaxed">{data.aiWeeklyReport.executiveSummary}</p>
        <div className="grid md:grid-cols-2 gap-4 text-xs">
          <div className="bg-white rounded-xl p-4 border border-slate-200 space-y-2">
            <div className="font-bold text-slate-900">Hotspot & Corridor Highlights</div>
            <ul className="list-disc pl-4 space-y-1 text-slate-700">
              {data.aiWeeklyReport.hotspotHighlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </div>
          <div className="bg-white rounded-xl p-4 border border-slate-200 space-y-2">
            <div className="font-bold text-slate-900">Recommended Engineering Actions</div>
            <ul className="list-disc pl-4 space-y-1 text-slate-700">
              {data.aiWeeklyReport.recommendedActions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
