import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CloudRain,
  Compass,
  Droplets,
  FlaskConical,
  Gauge,
  Info,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Trees,
  Waves,
  Wind,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useWeatherSafety } from '../context/WeatherContext';
import { useCivicIntelligence } from '../context/CivicIntelligenceContext';
import { reverseGeocodeLucknow } from '../services/environmentalApiService';
import { NominatimAddressResult } from '../types/civicIntelligence';
import { DEMO_WEATHER_SCENARIOS } from '../data/demoWeatherData';
import { apiClient } from '../services/apiClient';
import { CivicIssue } from '../types/citypulse';
import { PredictedHazardMarker } from '../types/weatherSafety';
import { CityMapCanvas, isWithinLucknowBounds } from '../components/CityMapCanvas';

export const WeatherSafetyPage: React.FC = () => {
  const {
    overpassRoads,
    roadsLoading,
    roadsStatusLabel,
    refreshOverpassRoads,
  } = useCivicIntelligence();
  const [geoLat, setGeoLat] = useState(26.8467);
  const [geoLon, setGeoLon] = useState(80.9462);
  const [geoResult, setGeoResult] = useState<NominatimAddressResult | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);

  const {
    weather,
    loading,
    error,
    demoMode,
    setDemoMode,
    demoScenario,
    setDemoScenario,
    thresholds,
    setThresholds,
    resetThresholds,
    refreshWeather,
    waterlogging,
    treeFall,
    roadSafety,
    predictedMarkers,
  } = useWeatherSafety();

  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [selectedIssueId, setSelectedIssueId] = useState<number | null>(null);
  const [selectedPredicted, setSelectedPredicted] = useState<PredictedHazardMarker | null>(null);
  const [showThresholds, setShowThresholds] = useState(false);

  useEffect(() => {
    apiClient
      .listIssues()
      .then((list) => setIssues(list.filter((i) => isWithinLucknowBounds(i.latitude, i.longitude))))
      .catch(() => setIssues([]));
  }, []);

  const hourlyWindow = weather ? weather.hourly.slice(weather.currentIndex, weather.currentIndex + 24) : [];

  const waterloggingBadgeClass = (level?: string) => {
    if (level === 'VERY_HIGH') return 'bg-red-50 text-red-700 border-red-200';
    if (level === 'HIGH') return 'bg-orange-50 text-orange-700 border-orange-200';
    if (level === 'LOW') return 'bg-yellow-50 text-yellow-800 border-yellow-300';
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  };

  const treeFallBadgeClass = (level?: string) => {
    if (level === 'SEVERE' || level === 'HIGH') return 'bg-red-50 text-red-700 border-red-200';
    if (level === 'MODERATE') return 'bg-orange-50 text-orange-700 border-orange-200';
    if (level === 'LOW') return 'bg-yellow-50 text-yellow-800 border-yellow-300';
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  };

  const safetyBandClass = (band?: string) => {
    if (band === 'HIGH') return 'bg-red-600 text-white';
    if (band === 'MODERATE') return 'bg-orange-500 text-white';
    if (band === 'LOW') return 'bg-yellow-500 text-slate-950';
    return 'bg-emerald-600 text-white';
  };

  return (
    <div className="space-y-6">
      {/* Header + Demo Mode Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold mb-1.5">
            <CloudRain className="w-3.5 h-3.5" />
            Lucknow (26.8467°N, 80.9462°E) · Asia/Kolkata · {demoMode ? 'DEMO DATA' : 'Open-Meteo Live'}
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            AI Road Weather &amp; Hazard Prediction System
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Forecast-driven waterlogging prediction, tree-fall / branch-break risk estimates, and combined Lucknow road safety scoring.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowThresholds((v) => !v)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Thresholds
          </button>

          <button
            type="button"
            onClick={() => void refreshWeather()}
            disabled={demoMode || loading}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Live Weather
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={demoMode}
            data-testid="demo-mode-toggle"
            onClick={() => {
              setDemoMode(!demoMode);
              setSelectedPredicted(null);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-colors ${
              demoMode
                ? 'bg-amber-500 text-slate-950 border-amber-600 shadow-sm'
                : 'bg-navy-900 text-white border-navy-900 hover:bg-navy-800'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            {demoMode ? 'DEMO MODE: ON' : 'Enable DEMO MODE'}
          </button>
        </div>
      </div>

      {/* Prominent DEMO DATA Banner & Scenario Switcher */}
      {demoMode && (
        <div
          className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 space-y-3"
          data-testid="demo-mode-banner"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-md bg-amber-500 text-slate-950 text-xs font-extrabold tracking-wide">
                DEMO DATA
              </span>
              <span className="text-sm font-bold text-amber-950">
                Simulated Weather Demonstration Active — Real Open-Meteo API Data Is Hidden
              </span>
            </div>
            <span className="text-[11px] font-medium text-amber-900">
              Demo predictions are never saved as real citizen reports or verified incidents.
            </span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {DEMO_WEATHER_SCENARIOS.map((sc) => {
              const active = demoScenario === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    setDemoScenario(sc.id);
                    setSelectedPredicted(null);
                  }}
                  className={`text-left p-3 rounded-xl border transition-all ${
                    active
                      ? 'bg-navy-900 text-white border-navy-900 shadow-sm'
                      : 'bg-white text-slate-800 border-amber-200 hover:border-amber-400'
                  }`}
                >
                  <div className="text-xs font-bold">{sc.label}</div>
                  <div className={`text-[11px] font-mono mt-0.5 ${active ? 'text-amber-300' : 'text-amber-700'}`}>
                    {sc.shortTag}
                  </div>
                  <div className={`text-[11px] mt-1 line-clamp-2 ${active ? 'text-slate-300' : 'text-slate-600'}`}>
                    {sc.summary}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Configurable Thresholds Panel */}
      {showThresholds && (
        <div className="card-surface p-5 space-y-4 border-blue-200">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-blue-600" />
              Configurable Prediction Thresholds
            </h2>
            <button
              type="button"
              onClick={resetThresholds}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Reset Defaults
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 block">1h Rain Low Risk (mm)</span>
              <input
                type="number"
                min={1}
                value={thresholds.waterloggingRain1hLowMm}
                onChange={(e) =>
                  setThresholds((p) => ({ ...p, waterloggingRain1hLowMm: Number(e.target.value) || 5 }))
                }
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 block">1h Rain High Risk (mm)</span>
              <input
                type="number"
                min={1}
                value={thresholds.waterloggingRain1hHighMm}
                onChange={(e) =>
                  setThresholds((p) => ({ ...p, waterloggingRain1hHighMm: Number(e.target.value) || 15 }))
                }
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 block">3h Rain Very High (mm)</span>
              <input
                type="number"
                min={1}
                value={thresholds.waterloggingRain3hVeryHighMm}
                onChange={(e) =>
                  setThresholds((p) => ({ ...p, waterloggingRain3hVeryHighMm: Number(e.target.value) || 30 }))
                }
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 block">Gust High Risk (km/h)</span>
              <input
                type="number"
                min={10}
                value={thresholds.treeFallGustHighKmh}
                onChange={(e) =>
                  setThresholds((p) => ({ ...p, treeFallGustHighKmh: Number(e.target.value) || 60 }))
                }
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200"
              />
            </label>
          </div>
        </div>
      )}

      {/* Error State (Live API failure without fake fallback) */}
      {!demoMode && error && (
        <div className="card-surface p-5 border-red-200 bg-red-50 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-sm font-bold text-red-800">Open-Meteo Weather Service Unavailable</div>
            <div className="text-xs text-red-700">{error}</div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshWeather()}
              className="px-3 py-2 rounded-xl bg-white border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              Retry Open-Meteo
            </button>
            <button
              type="button"
              onClick={() => setDemoMode(true)}
              className="px-3 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400"
            >
              Switch to DEMO MODE
            </button>
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && !weather && (
        <div className="card-surface p-10 text-center text-sm text-slate-500">
          Fetching live Lucknow weather forecast from Open-Meteo (Asia/Kolkata)...
        </div>
      )}

      {/* Main Dashboard Content */}
      {weather && waterlogging && treeFall && roadSafety && (
        <>
          {/* Source & Timestamp Bar */}
          <div className="card-surface px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-slate-900">Data Source:</span>
              {weather.isDemoData ? (
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">
                  DEMO DATA ({weather.scenarioLabel})
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                  Open-Meteo Live Forecast API
                </span>
              )}
              <span>· Forecast-area level estimates (not street-level sensors)</span>
            </div>
            <div className="font-mono text-[11px] text-slate-500">
              Updated: {weather.fetchedAtIst}
            </div>
          </div>

          {/* Top 4 Prediction & Safety Cards */}
          <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* 1. Current Weather Conditions */}
            <div className="card-surface p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Current Weather Conditions
                </span>
                <CloudRain className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <div className="text-xl font-bold text-slate-900">{weather.current.weatherLabel}</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Rain prob: <strong>{weather.current.precipitationProbability}%</strong> · Humidity:{' '}
                  <strong>{weather.current.relativeHumidity}%</strong>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                <div>
                  <span className="text-slate-400 block">1h Rain</span>
                  <span className="font-bold text-slate-900">{weather.current.rainMm} mm</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Wind / Gusts</span>
                  <span className="font-bold text-slate-900">
                    {weather.current.windSpeedKmh} / {weather.current.windGustsKmh} km/h
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">3h Accumulated</span>
                  <span className="font-bold text-slate-900">{weather.rain3hAccumulatedMm} mm</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Soil Moisture</span>
                  <span className="font-bold text-slate-900">{weather.current.soilMoisture} m³/m³</span>
                </div>
              </div>
            </div>

            {/* 2. Predicted Waterlogging Risk */}
            <div className="card-surface p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Waterlogging Risk
                </span>
                <Waves className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <span
                  data-testid="waterlogging-risk-badge"
                  className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold border ${waterloggingBadgeClass(
                    waterlogging.level
                  )}`}
                >
                  {waterlogging.label}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{waterlogging.summary}</p>
              <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-100 space-y-1">
                <div>
                  1h Rain: <strong>{waterlogging.rain1hMm} mm</strong> · 3h Acc:{' '}
                  <strong>{waterlogging.rain3hAccumulatedMm} mm</strong>
                </div>
                <div className="italic text-slate-400">{waterlogging.disclaimer}</div>
              </div>
            </div>

            {/* 3. Tree-Fall & Branch-Break Risk */}
            <div className="card-surface p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Tree-Fall &amp; Branch Risk
                </span>
                <Trees className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <span
                  data-testid="treefall-risk-badge"
                  className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold border ${treeFallBadgeClass(
                    treeFall.level
                  )}`}
                >
                  {treeFall.label}
                </span>
              </div>
              <p className="text-xs text-slate-700 font-medium leading-relaxed">{treeFall.warning}</p>
              <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-100 space-y-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Wind className="w-3.5 h-3.5 text-slate-400" />
                  <span>Gusts: <strong>{treeFall.windGustsKmh} km/h</strong></span>
                  {treeFall.highSoilMoisture && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                      High Soil Moisture
                    </span>
                  )}
                </div>
                <div className="italic text-slate-400">{treeFall.disclaimer}</div>
              </div>
            </div>

            {/* 4. Overall Road Safety Score */}
            <div className="card-surface p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Overall Road Safety Score
                </span>
                <Gauge className="w-5 h-5 text-navy-900" />
              </div>
              <div className="flex items-baseline gap-2.5">
                <span
                  data-testid="road-safety-score"
                  className="text-3xl font-extrabold text-slate-900"
                >
                  {roadSafety.score}
                  <span className="text-sm font-semibold text-slate-400">/100</span>
                </span>
                <span
                  data-testid="road-safety-band"
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${safetyBandClass(
                    roadSafety.band
                  )}`}
                >
                  {roadSafety.bandLabel}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    roadSafety.score >= 76
                      ? 'bg-red-600'
                      : roadSafety.score >= 51
                      ? 'bg-orange-500'
                      : roadSafety.score >= 26
                      ? 'bg-yellow-500'
                      : 'bg-emerald-600'
                  }`}
                  style={{ width: `${roadSafety.score}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-100 space-y-1">
                <div>
                  Active reports: <strong>{roadSafety.activePotholesCount}</strong> potholes ·{' '}
                  <strong>{roadSafety.activeRoadDamageCount}</strong> road damage ·{' '}
                  <strong>{roadSafety.activeComplaintsCount}</strong> open
                </div>
                <div className="italic text-slate-400">{roadSafety.disclaimer}</div>
              </div>
            </div>
          </div>

          {/* Map + Road Safety Alerts / Predicted Hazard Feed */}
          <div className="grid lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Compass className="w-4 h-4 text-blue-600" />
                  Lucknow Weather &amp; Citizen Hazard Map
                </h2>
                <Link to="/map" className="text-xs font-semibold text-blue-600 hover:underline">
                  Open Full Safety Map →
                </Link>
              </div>
              <CityMapCanvas
                issues={issues}
                predictedMarkers={predictedMarkers}
                selectedPredictedMarkerId={selectedPredicted?.id || null}
                onSelectPredictedMarker={(m) => setSelectedPredicted(m)}
                selectedIssueId={selectedIssueId}
                onSelectIssue={(i) => {
                  setSelectedPredicted(null);
                  setSelectedIssueId(i.id);
                }}
                weatherOverlayActive={true}
                heightClass="h-[460px]"
              />
            </div>

            <div className="lg:col-span-5 space-y-4">
              {/* Road Safety Alerts */}
              <div className="card-surface p-5 space-y-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-orange-600" />
                  Road Safety Alerts ({roadSafety.alerts.length})
                </h2>
                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                  {roadSafety.alerts.map((al) => (
                    <div
                      key={al.id}
                      className={`p-3 rounded-xl border text-xs space-y-1 ${
                        al.severity === 'HIGH'
                          ? 'bg-red-50/70 border-red-200 text-red-950'
                          : al.severity === 'MODERATE'
                          ? 'bg-orange-50/70 border-orange-200 text-orange-950'
                          : al.severity === 'LOW'
                          ? 'bg-yellow-50/80 border-yellow-200 text-yellow-950'
                          : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                      }`}
                    >
                      <div className="font-bold flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        {al.title}
                      </div>
                      <p className="text-[11px] opacity-90">{al.detail}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Predicted Hazard Feed */}
              <div className="card-surface p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Droplets className="w-4 h-4 text-blue-600" />
                    Predicted Hazard Feed ({predictedMarkers.length} areas)
                  </h2>
                  {weather.isDemoData && (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                      DEMO DATA
                    </span>
                  )}
                </div>

                {predictedMarkers.length === 0 ? (
                  <div className="text-xs text-slate-500 py-4 text-center">
                    No weather-triggered hazard areas predicted under current conditions.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {predictedMarkers.map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setSelectedPredicted(pm)}
                        className={`w-full text-left p-3 rounded-xl border transition-colors space-y-1 ${
                          selectedPredicted?.id === pm.id
                            ? 'border-blue-500 bg-blue-50/50'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900">{pm.areaName}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              pm.riskLevel === 'HIGH'
                                ? 'bg-red-100 text-red-800'
                                : pm.riskLevel === 'MODERATE'
                                ? 'bg-orange-100 text-orange-800'
                                : 'bg-yellow-100 text-yellow-800'
                            }`}
                          >
                            {pm.riskLevel}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {pm.hazardType} · Source: {pm.source} · {pm.verificationStatus}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Hourly Weather Chart + 7-Day Weather Forecast */}
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 card-surface p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  24-Hour Lucknow Rainfall &amp; Wind Gust Forecast (IST)
                </h2>
                <span className="text-[11px] text-slate-500">
                  {weather.isDemoData ? 'DEMO DATA' : 'Open-Meteo Hourly'}
                </span>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hourlyWindow}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="timeLabelIst" tick={{ fontSize: 10 }} interval={2} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="rainMm" name="Rainfall (mm/h)" fill="#2563EB" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="windGustsKmh" name="Wind Gusts (km/h)" fill="#F97316" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 card-surface p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Precipitation Probability (%) — Next 24 Hours
                </h2>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={hourlyWindow}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="timeLabelIst" tick={{ fontSize: 10 }} interval={2} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="precipitationProbability"
                      name="Rain Probability (%)"
                      stroke="#0D9488"
                      strokeWidth={2.5}
                    />
                    <Line
                      type="monotone"
                      dataKey="windSpeedKmh"
                      name="Wind Speed (km/h)"
                      stroke="#6366F1"
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* 7-Day Weather Forecast */}
          <div className="card-surface p-5 space-y-4 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                7-Day Lucknow Road Weather Outlook (Asia/Kolkata)
              </h2>
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <Info className="w-3.5 h-3.5 text-blue-600" />
                Forecast estimates are advisory and do not represent official IMD alerts.
              </span>
            </div>
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                  <th className="py-2.5 px-3">Date (IST)</th>
                  <th className="py-2.5 px-3">Daily Rain Sum</th>
                  <th className="py-2.5 px-3">Max Rain Prob</th>
                  <th className="py-2.5 px-3">Max Wind / Gusts</th>
                  <th className="py-2.5 px-3">Advisory Signal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {weather.daily.map((day) => {
                  const highRisk =
                    day.precipitationSumMm >= 30 ||
                    day.windGustsMaxKmh >= thresholds.treeFallGustHighKmh;
                  const modRisk =
                    !highRisk &&
                    (day.precipitationSumMm >= 10 ||
                      day.windGustsMaxKmh >= thresholds.treeFallGustModerateKmh);
                  return (
                    <tr key={day.dateIso} className="hover:bg-slate-50/70">
                      <td className="py-3 px-3 font-semibold text-slate-900">{day.dateLabelIst}</td>
                      <td className="py-3 px-3 font-mono text-xs">{day.precipitationSumMm.toFixed(1)} mm</td>
                      <td className="py-3 px-3 font-mono text-xs">{day.precipitationProbabilityMax}%</td>
                      <td className="py-3 px-3 font-mono text-xs">
                        {day.windSpeedMaxKmh ?? Math.round(day.windGustsMaxKmh * 0.68)} / {day.windGustsMaxKmh} km/h
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            highRisk
                              ? 'bg-red-50 text-red-700'
                              : modRisk
                              ? 'bg-orange-50 text-orange-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {highRisk ? 'Elevated Weather Risk' : modRisk ? 'Watch Conditions' : 'Normal Outlook'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* OpenStreetMap Overpass Lucknow Road Network + Nominatim Reverse Geocoding */}
          <div className="grid lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 card-surface p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    OpenStreetMap Overpass — Lucknow Road Network ({overpassRoads.length} corridors)
                  </h2>
                  <p className="text-xs text-slate-500">{roadsStatusLabel}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void refreshOverpassRoads(true)}
                  disabled={roadsLoading}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
                >
                  {roadsLoading ? 'Fetching Overpass...' : 'Refresh OSM Roads'}
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                {overpassRoads.slice(0, 16).map((road) => (
                  <div key={road.osmId} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs">
                    <div className="font-bold text-slate-900 truncate">{road.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {road.localityHint} · Type: <span className="font-mono">{road.highwayType}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 card-surface p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Nominatim Reverse Geocoding (Lucknow)</h2>
              <p className="text-xs text-slate-500">
                Cached &amp; rate-throttled lookup resolving coordinates to Lucknow road &amp; ward metadata.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="0.0001"
                  value={geoLat}
                  onChange={(e) => setGeoLat(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                />
                <input
                  type="number"
                  step="0.0001"
                  value={geoLon}
                  onChange={(e) => setGeoLon(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                />
              </div>
              <button
                type="button"
                disabled={geoLoading}
                onClick={async () => {
                  setGeoLoading(true);
                  try {
                    const res = await reverseGeocodeLucknow(geoLat, geoLon);
                    setGeoResult(res);
                  } finally {
                    setGeoLoading(false);
                  }
                }}
                className="w-full py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 disabled:opacity-50"
              >
                {geoLoading ? 'Resolving via Nominatim...' : 'Reverse Geocode Coordinates'}
              </button>
              {geoResult && (
                <div className="p-3 rounded-xl border border-teal-200 bg-teal-50/50 text-xs space-y-1">
                  <div className="font-bold text-slate-900">{geoResult.road || geoResult.suburb || 'Lucknow Ward'}</div>
                  <div className="text-slate-600">{geoResult.displayName}</div>
                  <div className="text-[11px] text-teal-800 font-semibold">
                    Source: {geoResult.source} {geoResult.cached ? '(Cached)' : ''}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
