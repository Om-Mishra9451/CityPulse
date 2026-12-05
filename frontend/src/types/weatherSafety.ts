export type WeatherScenarioId = 'HEAVY_RAIN' | 'STRONG_WIND' | 'EXTREME_WEATHER' | 'NORMAL';

export type WeatherDataSource = 'OPEN_METEO' | 'DEMO_DATA';

export type WaterloggingRiskLevel = 'NONE' | 'LOW' | 'HIGH' | 'VERY_HIGH';

export type TreeFallRiskLevel = 'NONE' | 'LOW' | 'MODERATE' | 'HIGH' | 'SEVERE';

export type RoadSafetyBand = 'SAFE' | 'LOW' | 'MODERATE' | 'HIGH';

export type MapRiskTier = 'LOW' | 'MODERATE' | 'HIGH';

export interface WeatherThresholdsConfig {
  waterloggingRain1hLowMm: number;
  waterloggingRain1hHighMm: number;
  waterloggingRain3hVeryHighMm: number;
  treeFallGustLowKmh: number;
  treeFallGustModerateKmh: number;
  treeFallGustHighKmh: number;
  treeFallGustSevereKmh: number;
  highSoilMoistureThreshold: number;
  heavyRainForTreeFallMm: number;
}

export interface HourlyWeatherPoint {
  timeIso: string;
  timeLabelIst: string;
  rainMm: number;
  precipitationMm: number;
  precipitationProbability: number;
  showersMm: number;
  windSpeedKmh: number;
  windGustsKmh: number;
  relativeHumidity: number;
  soilMoisture: number;
  temperatureC?: number;
  weatherCode: number;
  weatherLabel: string;
}

export interface DailyWeatherPoint {
  dateIso: string;
  dateLabelIst: string;
  precipitationSumMm: number;
  precipitationProbabilityMax: number;
  windSpeedMaxKmh?: number;
  windGustsMaxKmh: number;
}

export interface LucknowWeatherData {
  source: WeatherDataSource;
  isDemoData: boolean;
  scenarioId?: WeatherScenarioId;
  scenarioLabel?: string;
  latitude: number;
  longitude: number;
  timezone: 'Asia/Kolkata';
  fetchedAtIso: string;
  fetchedAtIst: string;
  currentIndex: number;
  current: HourlyWeatherPoint;
  rain3hAccumulatedMm: number;
  peakRain1hNext6hMm: number;
  peakRain3hNext6hMm: number;
  peakWindGustsNext6hKmh: number;
  hourly: HourlyWeatherPoint[];
  daily: DailyWeatherPoint[];
}

export interface WaterloggingRiskPrediction {
  level: WaterloggingRiskLevel;
  label: string;
  rain1hMm: number;
  rain3hAccumulatedMm: number;
  proneAreasAtElevatedRisk: string[];
  summary: string;
  isPredictedEstimate: true;
  disclaimer: string;
}

export interface TreeFallRiskPrediction {
  level: TreeFallRiskLevel;
  label: string;
  windSpeedKmh: number;
  windGustsKmh: number;
  soilMoisture: number;
  highSoilMoisture: boolean;
  heavyRainPresent: boolean;
  warning: string;
  isPredictedEstimate: true;
  disclaimer: string;
}

export interface RoadSafetyAlert {
  id: string;
  title: string;
  detail: string;
  severity: 'INFO' | 'LOW' | 'MODERATE' | 'HIGH';
  category: 'WATERLOGGING' | 'TREE_FALL' | 'OBSTRUCTION' | 'DRIVING_SAFETY' | 'MULTI_HAZARD';
}

export interface RoadSafetyAssessment {
  score: number; // 0-100
  band: RoadSafetyBand;
  bandLabel: string;
  alerts: RoadSafetyAlert[];
  contributors: {
    waterloggingPoints: number;
    treeFallPoints: number;
    weatherIntensityPoints: number;
    potholePoints: number;
    roadDamagePoints: number;
    citizenComplaintPoints: number;
  };
  activePotholesCount: number;
  activeRoadDamageCount: number;
  activeComplaintsCount: number;
  evaluatedAtIst: string;
  isEstimatedScore: true;
  disclaimer: string;
}

export interface PredictedHazardMarker {
  id: string;
  hazardType: 'Predicted Waterlogging Risk' | 'Predicted Tree / Branch Risk' | 'Combined Weather Road Risk';
  areaName: string;
  latitude: number;
  longitude: number;
  riskLevel: MapRiskTier;
  weatherDataSummary: string;
  predictionTimestampIst: string;
  source: 'Open-Meteo' | 'Demo Data';
  verificationStatus: 'Predicted (Unverified)';
  isDemoData: boolean;
  isWaterloggingProneArea: boolean;
}
