import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { WeatherProvider } from '../context/WeatherContext';
import { CivicIntelligenceProvider } from '../context/CivicIntelligenceContext';
import { WeatherSafetyPage } from '../pages/WeatherSafetyPage';
import { CityMapCanvas } from '../components/CityMapCanvas';
import { buildDemoWeatherDataset } from '../data/demoWeatherData';
import { normalizeOpenMeteoPayload } from '../services/weatherApiClient';
import {
  buildPredictedHazardMarkers,
  DEFAULT_WEATHER_THRESHOLDS,
  evaluateRoadSafety,
  predictTreeFallRisk,
  predictWaterloggingRisk,
} from '../services/weatherPredictionEngine';
import { DEMO_ISSUES, DEMO_POTHOLES } from '../data/demoData';

vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 600, height: 280 }}>{children}</div>
    ),
  };
});

vi.mock('../services/supabaseClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/supabaseClient')>();
  return {
    ...actual,
    isSupabaseConfigured: false,
    supabase: null,
  };
});

describe('AI Weather Hazard Prediction & Road Safety System', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  it('normalizes Open-Meteo hourly and 7-day payloads safely with null/missing guards', () => {
    const now = new Date('2026-12-05T05:30:00Z'); // 11:00 IST
    const normalized = normalizeOpenMeteoPayload(
      {
        latitude: 26.8467,
        longitude: 80.9462,
        hourly: {
          time: ['2026-12-05T09:00', '2026-12-05T10:00', '2026-12-05T11:00'],
          rain: [4, null, 16],
          precipitation: [4, 2, 16],
          precipitation_probability: [60, 70, 90],
          showers: [0, null, 2],
          wind_speed_10m: [15, 20, 32],
          wind_gusts_10m: [22, 35, 48],
          relative_humidity_2m: [80, 85, 92],
          soil_moisture_0_to_7cm: [0.25, 0.30, 0.36],
          weather_code: [61, 63, 65],
        },
        daily: {
          time: ['2026-12-05'],
          precipitation_sum: [22],
          precipitation_probability_max: [90],
          wind_gusts_10m_max: [48],
        },
      },
      now
    );

    expect(normalized.source).toBe('OPEN_METEO');
    expect(normalized.isDemoData).toBe(false);
    expect(normalized.timezone).toBe('Asia/Kolkata');
    expect(normalized.currentIndex).toBe(2);
    expect(normalized.current.rainMm).toBe(16);
    expect(normalized.rain3hAccumulatedMm).toBe(22); // 4 + 2 + 16
    expect(normalized.daily).toHaveLength(1);
  });

  it('predicts waterlogging and tree-fall risks accurately across all 4 demo scenarios', () => {
    const heavyRain = buildDemoWeatherDataset('HEAVY_RAIN');
    const wlHeavy = predictWaterloggingRisk(heavyRain);
    expect(wlHeavy.rain1hMm).toBe(20);
    expect(wlHeavy.rain3hAccumulatedMm).toBe(35);
    expect(wlHeavy.level).toBe('VERY_HIGH');

    const strongWind = buildDemoWeatherDataset('STRONG_WIND');
    const tfWind = predictTreeFallRisk(strongWind);
    expect(tfWind.windSpeedKmh).toBe(45);
    expect(tfWind.windGustsKmh).toBe(65);
    expect(tfWind.level).toBe('HIGH');
    expect(tfWind.warning).toMatch(/Strong wind conditions may increase the risk of falling branches or vulnerable trees/i);

    const extreme = buildDemoWeatherDataset('EXTREME_WEATHER');
    const safetyExtreme = evaluateRoadSafety({
      weather: extreme,
      issues: DEMO_ISSUES,
      potholes: DEMO_POTHOLES,
    });
    expect(safetyExtreme.score).toBeGreaterThanOrEqual(76);
    expect(safetyExtreme.band).toBe('HIGH');

    const normal = buildDemoWeatherDataset('NORMAL');
    const wlNormal = predictWaterloggingRisk(normal);
    const tfNormal = predictTreeFallRisk(normal);
    expect(wlNormal.level).toBe('NONE');
    expect(tfNormal.level).toBe('NONE');
    expect(buildPredictedHazardMarkers(normal)).toEqual([]);
  });

  it('respects configurable thresholds for predictions', () => {
    const heavyRain = buildDemoWeatherDataset('HEAVY_RAIN');
    const strictThresholds = {
      ...DEFAULT_WEATHER_THRESHOLDS,
      waterloggingRain3hVeryHighMm: 100,
      waterloggingRain1hHighMm: 25,
    };
    const res = predictWaterloggingRisk(heavyRain, strictThresholds);
    expect(res.level).toBe('LOW');
  });

  it('renders predicted hazard markers on CityMapCanvas and displays full details on click', () => {
    const extreme = buildDemoWeatherDataset('EXTREME_WEATHER');
    const markers = buildPredictedHazardMarkers(extreme);
    expect(markers.length).toBeGreaterThan(0);

    const onSelectPred = vi.fn();
    render(
      <MemoryRouter>
        <CityMapCanvas
          issues={DEMO_ISSUES}
          predictedMarkers={markers}
          selectedPredictedMarkerId={markers[0].id}
          onSelectPredictedMarker={onSelectPred}
          weatherOverlayActive={true}
        />
      </MemoryRouter>
    );

    expect(screen.getByText(markers[0].areaName)).toBeInTheDocument();
    expect(screen.getByText(markers[0].source)).toBeInTheDocument();
    expect(screen.getByText('Predicted (Unverified)')).toBeInTheDocument();
  });

  it('supports Demo Mode switching across scenarios and clean Open-Meteo error handling in WeatherSafetyPage', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Open-Meteo network unreachable'));

    render(
      <AuthProvider>
        <WeatherProvider>
          <CivicIntelligenceProvider>
            <MemoryRouter>
              <WeatherSafetyPage />
            </MemoryRouter>
          </CivicIntelligenceProvider>
        </WeatherProvider>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Open-Meteo Weather Service Unavailable/i)).toBeInTheDocument();
    });

    // Enable Demo Mode
    fireEvent.click(screen.getByTestId('demo-mode-toggle'));
    expect(screen.getByTestId('demo-mode-banner')).toBeInTheDocument();
    expect(screen.getByTestId('waterlogging-risk-badge')).toHaveTextContent(/Very High Waterlogging Risk/i);

    // Switch to Scenario B — Strong Wind
    fireEvent.click(screen.getByRole('button', { name: /Scenario B — Strong Wind/i }));
    expect(screen.getByTestId('treefall-risk-badge')).toHaveTextContent(/High Tree \/ Branch Risk/i);

    // Switch to Scenario C — Extreme Weather
    fireEvent.click(screen.getByRole('button', { name: /Scenario C — Extreme Weather/i }));
    expect(screen.getByTestId('road-safety-band')).toHaveTextContent(/High risk/i);

    // Switch to Scenario D — Normal Weather
    fireEvent.click(screen.getByRole('button', { name: /Scenario D — Normal Weather/i }));
    expect(screen.getByTestId('waterlogging-risk-badge')).toHaveTextContent(/Minimal Predicted Waterlogging Risk/i);
    expect(screen.getByTestId('treefall-risk-badge')).toHaveTextContent(/Minimal Wind \/ Branch Risk/i);
  });
});
