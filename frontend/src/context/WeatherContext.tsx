import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { apiClient } from '../services/apiClient';
import { fetchLucknowOpenMeteoWeather } from '../services/weatherApiClient';
import { buildDemoWeatherDataset } from '../data/demoWeatherData';
import {
  buildPredictedHazardMarkers,
  DEFAULT_WEATHER_THRESHOLDS,
  evaluateRoadSafety,
  predictTreeFallRisk,
  predictWaterloggingRisk,
} from '../services/weatherPredictionEngine';
import { CivicIssue, PotholeRecord } from '../types/citypulse';
import {
  LucknowWeatherData,
  PredictedHazardMarker,
  RoadSafetyAssessment,
  TreeFallRiskPrediction,
  WaterloggingRiskPrediction,
  WeatherScenarioId,
  WeatherThresholdsConfig,
} from '../types/weatherSafety';

const AUTO_REFRESH_MS = 10 * 60 * 1000; // 10 minutes

interface WeatherContextValue {
  weather: LucknowWeatherData | null;
  loading: boolean;
  error: string;
  demoMode: boolean;
  setDemoMode: (enabled: boolean) => void;
  demoScenario: WeatherScenarioId;
  setDemoScenario: (scenario: WeatherScenarioId) => void;
  thresholds: WeatherThresholdsConfig;
  setThresholds: React.Dispatch<React.SetStateAction<WeatherThresholdsConfig>>;
  resetThresholds: () => void;
  refreshWeather: () => Promise<void>;
  waterlogging: WaterloggingRiskPrediction | null;
  treeFall: TreeFallRiskPrediction | null;
  roadSafety: RoadSafetyAssessment | null;
  predictedMarkers: PredictedHazardMarker[];
}

const WeatherContext = createContext<WeatherContextValue | undefined>(undefined);

export const WeatherProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { lastIssueEvent, lastPotholeEvent } = useAuth();
  const [liveWeather, setLiveWeather] = useState<LucknowWeatherData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [demoMode, setDemoMode] = useState<boolean>(false);
  const [demoScenario, setDemoScenario] = useState<WeatherScenarioId>('HEAVY_RAIN');
  const [thresholds, setThresholds] = useState<WeatherThresholdsConfig>(DEFAULT_WEATHER_THRESHOLDS);
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [potholes, setPotholes] = useState<PotholeRecord[]>([]);

  const loadRoadContext = useCallback(async () => {
    try {
      const [issueList, potholeList] = await Promise.all([
        apiClient.listIssues().catch(() => [] as CivicIssue[]),
        apiClient.listPotholes().catch(() => [] as PotholeRecord[]),
      ]);
      setIssues(issueList);
      setPotholes(potholeList);
    } catch {
      // Non-fatal; road safety engine gracefully handles empty lists
    }
  }, []);

  const refreshWeather = useCallback(async () => {
    if (demoMode) {
      setError('');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await fetchLucknowOpenMeteoWeather();
      setLiveWeather(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to fetch live Lucknow weather from Open-Meteo.'
      );
    } finally {
      setLoading(false);
    }
  }, [demoMode]);

  useEffect(() => {
    loadRoadContext();
  }, [loadRoadContext, lastIssueEvent?.receivedAt, lastPotholeEvent]);

  useEffect(() => {
    if (demoMode) {
      setLoading(false);
      setError('');
      return;
    }
    void refreshWeather();
    const timer = window.setInterval(() => {
      void refreshWeather();
    }, AUTO_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [demoMode, refreshWeather]);

  const weather: LucknowWeatherData | null = useMemo(() => {
    if (demoMode) {
      return buildDemoWeatherDataset(demoScenario);
    }
    return liveWeather;
  }, [demoMode, demoScenario, liveWeather]);

  const waterlogging = useMemo(() => {
    if (!weather) return null;
    return predictWaterloggingRisk(weather, thresholds);
  }, [weather, thresholds]);

  const treeFall = useMemo(() => {
    if (!weather) return null;
    return predictTreeFallRisk(weather, thresholds);
  }, [weather, thresholds]);

  const roadSafety = useMemo(() => {
    if (!weather) return null;
    return evaluateRoadSafety({ weather, issues, potholes, thresholds });
  }, [weather, issues, potholes, thresholds]);

  const predictedMarkers = useMemo(() => {
    if (!weather) return [];
    return buildPredictedHazardMarkers(weather, thresholds);
  }, [weather, thresholds]);

  const resetThresholds = () => setThresholds(DEFAULT_WEATHER_THRESHOLDS);

  return (
    <WeatherContext.Provider
      value={{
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
      }}
    >
      {children}
    </WeatherContext.Provider>
  );
};

export function useWeatherSafety(): WeatherContextValue {
  const ctx = useContext(WeatherContext);
  if (!ctx) throw new Error('useWeatherSafety must be used inside WeatherProvider');
  return ctx;
}
