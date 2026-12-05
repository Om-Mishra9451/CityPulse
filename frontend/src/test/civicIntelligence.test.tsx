import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { WeatherProvider } from '../context/WeatherContext';
import { CivicIntelligenceProvider } from '../context/CivicIntelligenceContext';
import { ReportGuardPage } from '../pages/ReportGuardPage';
import { CivicTrustPage } from '../pages/CivicTrustPage';
import { DuplicateDetectionPage } from '../pages/DuplicateDetectionPage';
import { AccountabilityPage } from '../pages/AccountabilityPage';
import {
  DEMO_ACCOUNTABILITY_TICKETS,
  DEMO_AUTHORITY_PROFILES,
  DEMO_CITIZEN_TRUST_PROFILES,
  DEMO_CIVIC_ISSUES,
  DEMO_DUPLICATE_MATCHES,
  DEMO_ENVIRONMENTAL_ALERTS,
  DEMO_FIELD_WORKER_PROFILES,
  DEMO_VERIFICATIONS,
} from '../data/civicIntelligenceDemoData';
import {
  computePhashSimilarityPct,
  detectDuplicateComplaints,
  runReportGuardVerification,
} from '../services/reportGuardService';
import { applyTrustScoreEvent, getTrustLevelFromScore, reversePenaltyEntry } from '../services/civicTrustService';
import { computeDepartmentAccountabilityMetrics, isIssueOverdue } from '../services/accountabilityService';
import {
  FALLBACK_LUCKNOW_ROADS,
  findNearestLucknowRoad,
  normalizeOverpassElements,
  reverseGeocodeLucknow,
} from '../services/environmentalApiService';

vi.mock('../services/supabaseClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/supabaseClient')>();
  return {
    ...actual,
    isSupabaseConfigured: false,
    supabase: null,
  };
});

describe('CityPulse Civic Intelligence & Accountability Upgrade', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('meets all Module 5 Demo Mode dataset minimums across Lucknow localities', () => {
    expect(DEMO_CIVIC_ISSUES.length).toBeGreaterThanOrEqual(25);
    expect(DEMO_CIVIC_ISSUES.filter((i) => i.status === 'RESOLVED').length).toBe(10);
    expect(DEMO_CIVIC_ISSUES.filter((i) => isIssueOverdue(i)).length).toBeGreaterThanOrEqual(5);
    expect(DEMO_DUPLICATE_MATCHES.length).toBe(8);
    expect(DEMO_VERIFICATIONS.filter((v) => v.verificationStatus === 'Suspicious').length).toBe(5);
    expect(DEMO_CITIZEN_TRUST_PROFILES.length).toBe(15);
    expect(DEMO_AUTHORITY_PROFILES.length).toBe(5);
    expect(DEMO_FIELD_WORKER_PROFILES.length).toBe(8);
    expect(DEMO_ACCOUNTABILITY_TICKETS.length).toBe(10);
    expect(DEMO_ENVIRONMENTAL_ALERTS.length).toBe(5);
  });

  it('runs AI ReportGuard verification safely without treating missing EXIF GPS as fraud', async () => {
    const file = new File(['dummy-jpeg-bytes'], 'hazratganj_pothole.jpg', { type: 'image/jpeg' });
    const result = await runReportGuardVerification({
      issueId: 'test-101',
      issueTitle: 'Deep pothole near Hazratganj Crossing',
      reporterId: 'demo-cit-01',
      reporterName: 'Aarav Mishra',
      locality: 'Hazratganj',
      category: 'POTHOLE',
      latitude: 26.861,
      longitude: 80.971,
      file,
      existingIssues: DEMO_CIVIC_ISSUES,
    });

    expect(result.verification.gpsConsistency).toBe('Unavailable');
    expect(result.verification.verificationStatus).not.toBe('Rejected after review');
    expect(result.verification.explanation).toContain('never treated as fraud');
    expect(result.verification.isSimulatedAi).toBe(true);
  });

  it('detects potential duplicates within 20-30m radius with same category, unresolved issue, and high pHash similarity', () => {
    const baseIssue = DEMO_CIVIC_ISSUES.find((i) => i.id === 9011)!; // unresolved Hazratganj POTHOLE
    expect(computePhashSimilarityPct(baseIssue.phash, baseIssue.phash)).toBe(100);

    const dup = detectDuplicateComplaints(
      {
        issueId: 'new-9999',
        title: 'Duplicate pothole next to Janpath entry',
        category: baseIssue.category,
        latitude: baseIssue.latitude + 0.00012, // ~13m north
        longitude: baseIssue.longitude,
        pHash: baseIssue.phash,
      },
      DEMO_CIVIC_ISSUES
    );

    expect(dup.bestMatch).not.toBeNull();
    expect(dup.bestMatch!.gpsDistanceMeters).toBeLessThanOrEqual(30);
    expect(dup.bestMatch!.isPrimaryUnresolved).toBe(true);
    expect(dup.duplicateProbability).toBeGreaterThanOrEqual(80);
  });

  it('enforces Civic Trust Score rules (+5, +2, -10, -15), human-confirmation guard, and penalty reversal', () => {
    expect(getTrustLevelFromScore(85)).toBe('Trusted Contributor');
    expect(getTrustLevelFromScore(50)).toBe('Regular Contributor');
    expect(getTrustLevelFromScore(30)).toBe('Needs Verification');
    expect(getTrustLevelFromScore(15)).toBe('Restricted Account');

    const baseline = DEMO_CITIZEN_TRUST_PROFILES[4]; // score 68
    expect(() =>
      applyTrustScoreEvent({
        profile: baseline,
        eventType: 'CONFIRMED_FALSE_COMPLAINT',
        reason: 'AI suspected editing',
        humanConfirmed: false,
      })
    ).toThrow(/Penalties require confirmed human review/i);

    const rewarded = applyTrustScoreEvent({
      profile: baseline,
      eventType: 'VERIFIED_COMPLAINT',
      reason: 'Genuine verified report',
      humanConfirmed: true,
    });
    expect(rewarded.updatedProfile.civicTrustScore).toBe(73);

    const penalized = applyTrustScoreEvent({
      profile: rewarded.updatedProfile,
      eventType: 'CONFIRMED_FALSE_COMPLAINT',
      reason: 'Confirmed false after moderator visit',
      humanConfirmed: true,
    });
    expect(penalized.updatedProfile.civicTrustScore).toBe(63);

    const reversed = reversePenaltyEntry(
      penalized.updatedProfile,
      penalized.historyEntry,
      'Super Admin',
      'Citizen uploaded valid follow-up evidence.'
    );
    expect(reversed.updatedProfile.civicTrustScore).toBe(73);
    expect(reversed.updatedPenaltyEntry.appealStatus).toBe('REVERSED');
  });

  it('computes department accountability metrics including overdue, reopened, escalated, and avg resolution time', () => {
    const metrics = computeDepartmentAccountabilityMetrics(
      DEMO_CIVIC_ISSUES,
      [],
      DEMO_ACCOUNTABILITY_TICKETS
    );
    const totalOverdue = metrics.reduce((s, m) => s + m.overdueCount, 0);
    const totalTickets = metrics.reduce((s, m) => s + m.accountabilityTicketsCount, 0);
    expect(totalOverdue).toBeGreaterThanOrEqual(5);
    expect(totalTickets).toBe(10);
  });

  it('normalizes OpenStreetMap Overpass ways, matches nearest road, and caches Nominatim reverse geocoding', async () => {
    const parsed = normalizeOverpassElements([
      {
        id: 7771,
        type: 'way',
        center: { lat: 26.8467, lon: 80.9462 },
        tags: { name: 'Mahatma Gandhi Marg', highway: 'primary', lanes: '4' },
      },
    ]);
    expect(parsed[0].localityHint).toBe('Hazratganj');
    const nearest = findNearestLucknowRoad(26.8548, 80.9964, FALLBACK_LUCKNOW_ROADS);
    expect(nearest.road?.localityHint).toBe('Gomti Nagar');

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        display_name: 'Hazratganj Crossing, Lucknow, Uttar Pradesh, 226001',
        address: { road: 'Mahatma Gandhi Marg', suburb: 'Hazratganj', city: 'Lucknow', postcode: '226001' },
      }),
    } as Response);

    const first = await reverseGeocodeLucknow(26.8467, 80.9462);
    const second = await reverseGeocodeLucknow(26.8467, 80.9462);
    expect(first.road).toBe('Mahatma Gandhi Marg');
    expect(second.cached).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    fetchSpy.mockRestore();
  });

  it('renders AI ReportGuard, Duplicate Detection, Civic Trust Score, and Accountability dashboards', async () => {
    const wrap = (ui: React.ReactNode) => (
      <AuthProvider>
        <WeatherProvider>
          <CivicIntelligenceProvider>
            <MemoryRouter>{ui}</MemoryRouter>
          </CivicIntelligenceProvider>
        </WeatherProvider>
      </AuthProvider>
    );

    const { unmount } = render(wrap(<ReportGuardPage />));
    expect(screen.getByText(/AI ReportGuard — Complaint Verification Console/i)).toBeInTheDocument();
    unmount();

    const r2 = render(wrap(<DuplicateDetectionPage />));
    expect(screen.getByText(/Perceptual Hash \(pHash\)/i)).toBeInTheDocument();
    r2.unmount();

    const r3 = render(wrap(<CivicTrustPage />));
    expect(screen.getByText(/Lucknow Civic Contribution Leaderboard/i)).toBeInTheDocument();
    r3.unmount();

    render(wrap(<AccountabilityPage />));
    expect(screen.getByText(/Authority Accountability & Escalation Dashboard/i)).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/Describe what failed/i), {
      target: { value: 'Overdue inspection not performed within 48h SLA window.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Accountability Ticket/i }));
    await waitFor(() => {
      expect(screen.getByText(/submitted for independent review/i)).toBeInTheDocument();
    });
  });
});
