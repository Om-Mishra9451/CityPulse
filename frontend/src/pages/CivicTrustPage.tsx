import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, ShieldAlert, Trophy, Undo2 } from 'lucide-react';
import { useCivicIntelligence } from '../context/CivicIntelligenceContext';
import { useAuth } from '../context/AuthContext';
import { isUserRestricted, TRUST_SCORE_RULES } from '../services/civicTrustService';
import { TrustEventType } from '../types/civicIntelligence';

const LEVEL_COLORS: Record<string, string> = {
  'Trusted Contributor': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Regular Contributor': 'bg-blue-50 text-blue-800 border-blue-200',
  'Needs Verification': 'bg-amber-50 text-amber-800 border-amber-200',
  'Restricted Account': 'bg-rose-50 text-rose-800 border-rose-200',
};

export const CivicTrustPage: React.FC = () => {
  const { user } = useAuth();
  const {
    demoMode,
    trustProfiles,
    scoreHistory,
    currentUserTrustProfile,
    awardTrustEvent,
    submitScoreAppeal,
    reviewPenaltyAppeal,
  } = useCivicIntelligence();

  const [selectedUserId, setSelectedUserId] = useState<string>(trustProfiles[0]?.userId || 'demo-cit-01');
  const [eventType, setEventType] =
    useState<Exclude<TrustEventType, 'INITIAL_BASELINE' | 'PENALTY_REVERSAL'>>('VERIFIED_COMPLAINT');
  const [reason, setReason] = useState('');
  const [humanConfirmed, setHumanConfirmed] = useState(true);
  const [appealDrafts, setAppealDrafts] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const canGovern = user?.role === 'MUNICIPAL_AUTHORITY' || user?.role === 'SUPER_ADMIN';

  const leaderboard = useMemo(
    () =>
      [...trustProfiles]
        .filter((p) => p.role === 'CITIZEN')
        .sort((a, b) => b.civicTrustScore - a.civicTrustScore),
    [trustProfiles]
  );

  const activeProfile = currentUserTrustProfile || trustProfiles[0];

  const handleAwardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setErrorMsg('');
    const res = await awardTrustEvent({
      userId: selectedUserId,
      eventType,
      reason: reason.trim() || TRUST_SCORE_RULES[eventType].label,
      humanConfirmed,
    });
    if (!res.ok) {
      setErrorMsg(res.error || 'Unable to update trust score.');
    } else {
      setFeedback(`Updated Civic Trust Score via ${eventType}.`);
      setReason('');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2">
            <Award className="w-7 h-7 text-indigo-600" />
            Civic Trust Score &amp; Citizen Reputation
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Transparent 0–100 civic reputation scoring (starting at 50), contribution rewards, appeals, and human-confirmed governance.
          </p>
        </div>
        {demoMode && (
          <span className="px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-950 text-xs font-bold">
            DEMO DATA ACTIVE (15 Citizen Profiles)
          </span>
        )}
      </div>

      {/* Safeguard Callout */}
      <div className="p-4 rounded-2xl border border-indigo-200 bg-indigo-50/50 text-xs text-indigo-950">
        <strong>Governance Guarantee:</strong> AI suspicion alone never reduces any citizen&apos;s trust score or triggers restrictions. Negative adjustments (-10 / -15) strictly require confirmed human moderator evidence and support appeal + admin reversal.
      </div>

      {/* Active Profile Card + Scoring Matrix */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {activeProfile && (
          <div className="lg:col-span-5 card-surface p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs text-slate-500">Your Civic Profile</div>
                <h2 className="text-xl font-extrabold text-slate-900">{activeProfile.fullName}</h2>
                <div className="text-xs text-slate-500">{activeProfile.locality}</div>
              </div>
              <div className="w-16 h-16 rounded-2xl bg-indigo-600 text-white flex flex-col items-center justify-center shadow-sm">
                <span className="text-2xl font-extrabold leading-none">{activeProfile.civicTrustScore}</span>
                <span className="text-[10px] opacity-80">/ 100</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${LEVEL_COLORS[activeProfile.trustLevel]}`}>
                {activeProfile.trustLevel}
              </span>
              {activeProfile.requiresAdditionalVerification && (
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-900">
                  Additional Photo Verification Required
                </span>
              )}
              {isUserRestricted(activeProfile) && (
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800">
                  Temporary Submission Restriction
                </span>
              )}
            </div>

            <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-indigo-600 transition-all"
                style={{ width: `${activeProfile.civicTrustScore}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs pt-1">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-400 block">Verified Complaints</span>
                <strong className="text-base text-slate-900">{activeProfile.verifiedComplaintsCount}</strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-400 block">Confirmed Abuse Flags</span>
                <strong className="text-base text-slate-900">{activeProfile.confirmedAbuseCount}</strong>
              </div>
            </div>
          </div>
        )}

        <div className="lg:col-span-7 card-surface p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Trust Score Tiers &amp; Event Rules</h2>
          <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/40">
              <strong>80–100: Trusted Contributor</strong>
              <p className="text-slate-600 mt-0.5">Fast-track community confirmation weight.</p>
            </div>
            <div className="p-3 rounded-xl border border-blue-200 bg-blue-50/40">
              <strong>50–79: Regular Contributor</strong>
              <p className="text-slate-600 mt-0.5">Starting baseline (50) for registered citizens.</p>
            </div>
            <div className="p-3 rounded-xl border border-amber-200 bg-amber-50/40">
              <strong>20–49: Needs Verification</strong>
              <p className="text-slate-600 mt-0.5">Requires additional live EXIF/site verification.</p>
            </div>
            <div className="p-3 rounded-xl border border-rose-200 bg-rose-50/40">
              <strong>0–19: Restricted Account</strong>
              <p className="text-slate-600 mt-0.5">Temporary cooldown after repeated confirmed spam.</p>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100">
            <div className="text-emerald-700 font-semibold">+5 · Genuine complaint verified</div>
            <div className="text-emerald-700 font-semibold">+2 · Independent citizen confirmation</div>
            <div className="text-rose-700 font-semibold">-10 · False complaint (confirmed after review)</div>
            <div className="text-rose-700 font-semibold">-15 / -10 · Confirmed spam / duplicate spam</div>
          </div>
        </div>
      </div>

      {/* Leaderboard + Score History */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 card-surface p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            Lucknow Civic Contribution Leaderboard
          </h2>
          <div className="space-y-2 max-h-[440px] overflow-y-auto pr-1">
            {leaderboard.map((profile, idx) => (
              <div
                key={profile.userId}
                className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center text-[11px]">
                    {idx + 1}
                  </span>
                  <div>
                    <div className="font-bold text-slate-900">{profile.fullName}</div>
                    <div className="text-[11px] text-slate-500">
                      {profile.locality} · {profile.verifiedComplaintsCount} verified
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-extrabold text-indigo-700">{profile.civicTrustScore}/100</div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${LEVEL_COLORS[profile.trustLevel]}`}>
                    {profile.trustLevel}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-5">
          {/* Score History & Appeals */}
          <div className="card-surface p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Score History, Penalties &amp; Appeals</h2>
            <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
              {scoreHistory.map((entry) => (
                <div key={entry.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{entry.userName}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold ${
                        entry.delta >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {entry.delta >= 0 ? `+${entry.delta}` : entry.delta} pts (Score: {entry.scoreAfter})
                    </span>
                  </div>
                  <div className="text-slate-700">{entry.reason}</div>
                  {entry.appealStatus !== 'NONE' && (
                    <div className="text-[11px] font-semibold text-amber-800 bg-amber-50 p-2 rounded-lg border border-amber-200">
                      Appeal Status: {entry.appealStatus} {entry.appealNotes ? `— "${entry.appealNotes}"` : ''}
                    </div>
                  )}

                  {entry.delta < 0 && entry.appealStatus === 'NONE' && (
                    <div className="flex gap-2 pt-1">
                      <input
                        value={appealDrafts[entry.id] || ''}
                        onChange={(e) => setAppealDrafts((prev) => ({ ...prev, [entry.id]: e.target.value }))}
                        placeholder="Provide explanation or site proof to appeal penalty..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!appealDrafts[entry.id]?.trim()) return;
                          void submitScoreAppeal(entry.id, appealDrafts[entry.id]);
                          setFeedback('Penalty appeal submitted for Super Admin review.');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700"
                      >
                        Appeal
                      </button>
                    </div>
                  )}

                  {canGovern && entry.delta < 0 && entry.appealStatus !== 'REVERSED' && (
                    <button
                      type="button"
                      onClick={() =>
                        void reviewPenaltyAppeal(entry.id, 'APPROVED_REVERSAL', 'Penalty reversed after authority/admin review.')
                      }
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 inline-flex items-center gap-1"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      Admin Reverse Penalty (+{Math.abs(entry.delta)})
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Authority / Admin Score Governance Console */}
          <form onSubmit={handleAwardSubmit} className="card-surface p-5 space-y-3 border-slate-300">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-indigo-600" />
              Moderator Trust Score Adjustment (Human-Confirmed)
            </h2>
            {feedback && <div className="text-xs text-emerald-700 font-semibold">{feedback}</div>}
            {errorMsg && <div className="text-xs text-rose-700 font-semibold">{errorMsg}</div>}
            <div className="grid sm:grid-cols-2 gap-2.5">
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              >
                {leaderboard.map((p) => (
                  <option key={p.userId} value={p.userId}>
                    {p.fullName} ({p.civicTrustScore})
                  </option>
                ))}
              </select>
              <select
                value={eventType}
                onChange={(e) =>
                  setEventType(e.target.value as Exclude<TrustEventType, 'INITIAL_BASELINE' | 'PENALTY_REVERSAL'>)
                }
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              >
                {Object.entries(TRUST_SCORE_RULES).map(([k, cfg]) => (
                  <option key={k} value={k}>
                    {cfg.label}
                  </option>
                ))}
              </select>
            </div>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Audit reason / linked complaint verification note..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={humanConfirmed}
                onChange={(e) => setHumanConfirmed(e.target.checked)}
              />
              Human moderator verified supporting evidence (required for negative penalties)
            </label>
            <button
              type="submit"
              disabled={!canGovern}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {canGovern ? 'Record Verified Trust Score Event' : 'Authority / Admin Role Required'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
