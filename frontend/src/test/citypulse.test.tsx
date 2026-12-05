import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { apiClient } from '../services/apiClient';
import { DemoBadge, PriorityBadge, StatusBadge } from '../components/Badges';
import { CityMapCanvas } from '../components/CityMapCanvas';
import { EmergencyAssistancePage } from '../pages/EmergencyAssistancePage';
import { GovernmentPortalsPage, GOVERNMENT_PORTALS } from '../pages/GovernmentPortalsPage';
import { PotholesPage } from '../pages/PotholesPage';
import { AuthProvider } from '../context/AuthContext';
import { DEMO_ISSUES, DEMO_POTHOLES } from '../data/demoData';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES, validateRoadImageFile } from '../services/supabaseClient';
import { mapSupabasePotholeRow } from '../utils/supabaseMappers';

vi.mock('../services/supabaseClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/supabaseClient')>();
  return {
    ...actual,
    isSupabaseConfigured: false,
    supabase: null,
  };
});

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="leaflet-map-mock">{children}</div>
  ),
  TileLayer: () => <div data-testid="leaflet-tile-mock" />,
  CircleMarker: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Popup: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  useMap: () => ({ flyTo: vi.fn(), getZoom: () => 12 }),
  useMapEvents: () => null,
}));

describe('CityPulse Frontend Suite', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders status, priority, and demo disclaimer badges accurately', () => {
    render(
      <div>
        <StatusBadge status="CITIZEN_VERIFICATION" />
        <PriorityBadge level="CRITICAL" score={91.4} />
        <DemoBadge isDemo />
      </div>
    );

    expect(screen.getByText('Citizen Verification')).toBeInTheDocument();
    expect(screen.getByText(/CRITICAL/)).toBeInTheDocument();
    expect(screen.getByText(/91/)).toBeInTheDocument();
    expect(screen.getByText('Pilot Sample')).toBeInTheDocument();
  });

  it('renders offline Lucknow Road Safety GIS map with issue markers', () => {
    const onSelect = vi.fn();
    render(
      <MemoryRouter>
        <CityMapCanvas issues={DEMO_ISSUES} onSelectIssue={onSelect} viewport="LUCKNOW" />
      </MemoryRouter>
    );

    expect(screen.getByText(/Lucknow Road Safety GIS/)).toBeInTheDocument();
  });

  it('falls back cleanly to demo store for duplicate checks and priority calculation when offline', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Backend offline'));

    const issues = await apiClient.listIssues();
    expect(issues.length).toBeGreaterThan(0);
    expect(apiClient.usingDemoFallback).toBe(true);

    const first = issues[0];
    const duplicates = await apiClient.checkDuplicates({
      latitude: first.latitude,
      longitude: first.longitude,
      category: first.category,
      description: first.description,
      perceptualHash: '8e4c2a1f9b7d3c50',
    });

    expect(duplicates.length).toBeGreaterThan(0);
    expect(duplicates[0].issueId).toBe(first.id);
  });

  it('never marks AI scan output as verified fact even in offline fallback', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Backend offline'));

    const file = new File([new Uint8Array([137, 80, 78, 71])], 'pothole_sector29.png', { type: 'image/png' });
    const scan = await apiClient.scanImage(file, 'deep pothole near metro gate');

    expect(scan.predicted_category).toBe('POTHOLE');
    expect(scan.is_verified_fact).toBe(false);
    expect(scan.perceptual_hash).toHaveLength(16);
  });

  it('supports create, update, and delete issue CRUD in offline demo store', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Backend offline'));

    const created = await apiClient.createIssue({
      title: 'Broken footpath slab near Metro',
      description: 'Loose concrete slab causing pedestrian hazard near exit.',
      category: 'ROAD_DAMAGE',
      severity: 'MEDIUM',
      latitude: 28.4725,
      longitude: 77.0724,
      addressText: 'IFFCO Chowk, Gurugram',
      citizensAffectedEstimate: 120,
    });

    const updated = await apiClient.updateIssue(created.id, {
      title: 'Broken footpath slab near Metro Gate 2',
      description: 'Loose concrete slab causing severe pedestrian hazard near exit.',
      category: 'ROAD_DAMAGE',
      severity: 'HIGH',
      addressText: 'IFFCO Chowk Gate 2, Gurugram',
      citizensAffectedEstimate: 220,
    });
    expect(updated.title).toContain('Gate 2');
    expect(updated.severity).toBe('HIGH');

    await apiClient.deleteIssue(created.id);
    const listAfter = await apiClient.listIssues();
    expect(listAfter.some((i) => i.id === created.id)).toBe(false);
  });

  it('never generates fake live news articles when backend GNews proxy is offline', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network error'));

    const news = await apiClient.getNews({ category: 'ROAD_ACCIDENTS', city: 'Lucknow' });
    expect(news.articles).toEqual([]);
    expect(news.totalArticles).toBe(0);
    expect(news.errorMessage).toBeTruthy();
  });

  it('provides immediate 112 emergency helpline and sorted Lucknow hospitals & blackspot disclaimer', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline'));

    const hospRes = await apiClient.getHospitals(26.8489, 80.9425);
    expect(hospRes.hospitals.length).toBeGreaterThanOrEqual(5);
    expect(hospRes.hospitals[0].distanceKm).toBeLessThanOrEqual(hospRes.hospitals[1].distanceKm);

    const blkRes = await apiClient.getBlackspots();
    expect(blkRes.isOfficialCertification).toBe(false);
    expect(blkRes.blackspots.length).toBeGreaterThan(0);

    render(
      <AuthProvider>
        <MemoryRouter>
          <EmergencyAssistancePage />
        </MemoryRouter>
      </AuthProvider>
    );
    const call112 = screen.getByRole('link', { name: /Call 112 Now/i });
    expect(call112).toHaveAttribute('href', 'tel:112');
  });

  it('renders Lucknow Pothole Monitoring Map with stats, DEMO DATA labels, and locality filtering', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline test mode'));

    render(
      <AuthProvider>
        <MemoryRouter>
          <PotholesPage />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('stat-total-potholes')).toHaveTextContent(String(DEMO_POTHOLES.length));
    });

    expect(screen.getByTestId('leaflet-map-mock')).toBeInTheDocument();
    expect(screen.getAllByText('DEMO DATA').length).toBeGreaterThan(0);

    const localitySelect = screen.getByLabelText('Filter by locality');
    fireEvent.change(localitySelect, { target: { value: 'Gomti Nagar' } });

    const gomtiCount = DEMO_POTHOLES.filter((p) => p.locality === 'Gomti Nagar').length;
    expect(screen.getByTestId('stat-total-potholes')).toHaveTextContent(String(gomtiCount));
  });

  it('supports pothole creation in Lucknow via apiClient fallback and marks non-demo', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline test mode'));

    const created = await apiClient.createPothole({
      title: 'Test crater on Lohia Path',
      roadName: 'Lohia Path',
      locality: 'Gomti Nagar',
      latitude: 26.854,
      longitude: 81.001,
      severity: 'High',
      description: 'Test description',
    });

    expect(created.district).toBe('Lucknow');
    expect(created.isDemo).toBe(false);
    expect(created.status).toBe('Pending');
  });

  it('validates image upload types/size limits and maps Supabase pothole records cleanly', () => {
    expect(ALLOWED_IMAGE_TYPES).toEqual(['image/jpeg', 'image/png', 'image/webp']);
    expect(MAX_IMAGE_BYTES).toBe(5 * 1024 * 1024);

    const badFile = new File(['abc'], 'script.svg', { type: 'image/svg+xml' });
    expect(() => validateRoadImageFile(badFile)).toThrow(/Unsupported image format/);

    const okFile = new File([new Uint8Array([1, 2, 3])], 'pothole.jpg', { type: 'image/jpeg' });
    expect(() => validateRoadImageFile(okFile)).not.toThrow();

    const mapped = mapSupabasePotholeRow({
      id: 42,
      complaint_code: 'LKO-PH-01042',
      user_id: 'user-uuid-123',
      title: 'Deep rutting',
      road_name: 'Kursi Road',
      locality: 'Jankipuram',
      district: 'Lucknow',
      latitude: 26.9218,
      longitude: 80.9522,
      severity: 'Critical',
      status: 'Rejected',
      description: 'Duplicate submission',
      image_url: 'https://example.supabase.co/storage/v1/object/public/road-report-images/u/p.jpg',
      is_demo: false,
      reported_at: '2026-12-04T10:00:00Z',
    });

    expect(mapped.complaintCode).toBe('LKO-PH-01042');
    expect(mapped.userId).toBe('user-uuid-123');
    expect(mapped.severity).toBe('Critical');
    expect(mapped.status).toBe('Rejected');
    expect(mapped.isDemo).toBe(false);
  });

  it('renders Government Road Portals with dynamic counts, filters, search, and disclaimer', () => {
    render(
      <MemoryRouter>
        <GovernmentPortalsPage />
      </MemoryRouter>
    );

    expect(screen.getByTestId('summary-total-portals')).toHaveTextContent(String(GOVERNMENT_PORTALS.length));
    expect(screen.getByRole('heading', { level: 2, name: 'UP PWD GIS Portal' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'UP PWD Nigrani' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'UP Jansunwai Portal' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'UP PWD Works Monitoring / Chanakya' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Jal Jeevan Mission UP' })).toBeInTheDocument();
    expect(
      screen.getByText(/not officially affiliated with the Government of Uttar Pradesh/i)
    ).toBeInTheDocument();

    const visitLinks = screen.getAllByRole('link', { name: /Visit Official Portal/i });
    expect(visitLinks).toHaveLength(GOVERNMENT_PORTALS.length);
    visitLinks.forEach((link) => {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    });

    fireEvent.click(screen.getByRole('button', { name: /Complaints \(1\)/i }));
    expect(screen.getByRole('heading', { level: 2, name: 'UP Jansunwai Portal' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'Jal Jeevan Mission UP' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^All \(/i }));
    const searchInput = screen.getByLabelText('Search government road portals');
    fireEvent.change(searchInput, { target: { value: 'Jansunwai' } });
    expect(screen.getByRole('heading', { level: 2, name: 'UP Jansunwai Portal' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'UP PWD GIS Portal' })).not.toBeInTheDocument();
  });
});
