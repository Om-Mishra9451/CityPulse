import React from 'react';
import { CATEGORY_LABELS, IssueCategory, IssueStatus, PriorityLevel, SeverityLevel, STATUS_LABELS } from '../types/citypulse';

export const PriorityBadge: React.FC<{ level: PriorityLevel; score?: number }> = ({ level, score }) => {
  const styles: Record<PriorityLevel, string> = {
    CRITICAL: 'bg-red-50 text-red-700 border-red-200',
    HIGH: 'bg-orange-50 text-orange-700 border-orange-200',
    MEDIUM: 'bg-blue-50 text-blue-700 border-blue-200',
    LOW: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[level]}`}>
      <span>{level}</span>
      {score !== undefined && <span className="font-mono opacity-80">({Math.round(score)})</span>}
    </span>
  );
};

export const SeverityBadge: React.FC<{ severity: SeverityLevel }> = ({ severity }) => {
  const styles: Record<SeverityLevel, string> = {
    CRITICAL: 'bg-red-600 text-white',
    HIGH: 'bg-orange-500 text-white',
    MEDIUM: 'bg-blue-600 text-white',
    LOW: 'bg-slate-600 text-white',
  };
  return <span className={`inline-flex px-2 py-0.5 rounded-md text-[11px] font-semibold ${styles[severity]}`}>{severity}</span>;
};

export const StatusBadge: React.FC<{ status: IssueStatus }> = ({ status }) => {
  const styles: Record<IssueStatus, string> = {
    REPORTED: 'bg-slate-100 text-slate-700 border-slate-200',
    AI_ANALYZED: 'bg-orange-50 text-orange-700 border-orange-200',
    UNDER_REVIEW: 'bg-orange-50 text-orange-700 border-orange-200',
    VERIFIED: 'bg-blue-50 text-blue-700 border-blue-200',
    ASSIGNED: 'bg-blue-100 text-blue-800 border-blue-200',
    IN_PROGRESS: 'bg-amber-50 text-amber-800 border-amber-200',
    RESOLUTION_SUBMITTED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    CITIZEN_VERIFICATION: 'bg-orange-100 text-orange-800 border-orange-300',
    RESOLVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    REOPENED: 'bg-red-50 text-red-700 border-red-200',
    REJECTED: 'bg-slate-200 text-slate-700 border-slate-300',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
};

export const CategoryPill: React.FC<{ category: IssueCategory }> = ({ category }) => {
  const isCriticalCat = category === 'ROAD_ACCIDENT';
  const isConstruction = category === 'ROAD_CONSTRUCTION';
  const cls = isCriticalCat
    ? 'bg-red-50 text-red-700 border-red-200'
    : isConstruction
    ? 'bg-blue-50 text-blue-700 border-blue-200'
    : 'bg-slate-100 text-slate-800 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${cls}`}>
      {CATEGORY_LABELS[category]}
    </span>
  );
};

export const DemoBadge: React.FC<{ isDemo?: boolean }> = ({ isDemo }) => {
  if (!isDemo) return null;
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-slate-100 text-slate-600 border border-slate-200"
      title="Pilot demonstration dataset — not live external telemetry"
    >
      Pilot Sample
    </span>
  );
};

export const ProvenanceBadge: React.FC<{ isDemo?: boolean; status: IssueStatus }> = ({ isDemo, status }) => {
  if (isDemo) {
    return <DemoBadge isDemo />;
  }
  const verified =
    status === 'VERIFIED' ||
    status === 'ASSIGNED' ||
    status === 'IN_PROGRESS' ||
    status === 'RESOLUTION_SUBMITTED' ||
    status === 'CITIZEN_VERIFICATION' ||
    status === 'RESOLVED';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide border ${
        verified
          ? 'bg-blue-50 text-blue-700 border-blue-200'
          : 'bg-amber-50 text-amber-800 border-amber-200'
      }`}
    >
      {verified ? 'Admin Verified' : 'Citizen Reported'}
    </span>
  );
};
