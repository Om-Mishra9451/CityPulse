import { CivicIssue, PotholeRecord } from '../types/citypulse';
import {
  LucknowWeatherData,
  MapRiskTier,
  PredictedHazardMarker,
  RoadSafetyAlert,
  RoadSafetyAssessment,
  RoadSafetyBand,
  TreeFallRiskLevel,
  TreeFallRiskPrediction,
  WaterloggingRiskLevel,
  WaterloggingRiskPrediction,
  WeatherThresholdsConfig,
} from '../types/weatherSafety';

export const DEFAULT_WEATHER_THRESHOLDS: WeatherThresholdsConfig = {
  waterloggingRain1hLowMm: 5,
  waterloggingRain1hHighMm: 15,
  waterloggingRain3hVeryHighMm: 30,
  treeFallGustLowKmh: 30,
  treeFallGustModerateKmh: 40,
  treeFallGustHighKmh: 60,
  treeFallGustSevereKmh: 80,
  highSoilMoistureThreshold: 0.34,
  heavyRainForTreeFallMm: 15,
};

export interface LucknowForecastArea {
  id: string;
  areaName: string;
  latitude: number;
  longitude: number;
  waterloggingProne: boolean;
  treeCanopyExposure: boolean;
}

export const LUCKNOW_FORECAST_AREAS: LucknowForecastArea[] = [
  {
    id: 'area-hazratganj',
    areaName: 'Hazratganj & Vidhan Sabha Marg Corridor',
    latitude: 26.8489,
    longitude: 80.9425,
    waterloggingProne: true,
    treeCanopyExposure: true,
  },
  {
    id: 'area-charbagh',
    areaName: 'Charbagh & Station Road Underpass Zone',
    latitude: 26.8322,
    longitude: 80.9195,
    waterloggingProne: true,
    treeCanopyExposure: false,
  },
  {
    id: 'area-gomtinagar',
    areaName: 'Gomti Nagar & Polytechnic – Shaheed Path Zone',
    latitude: 26.8548,
    longitude: 81.0012,
    waterloggingProne: true,
    treeCanopyExposure: true,
  },
  {
    id: 'area-alambagh',
    areaName: 'Alambagh & Awadh Crossing Underpass Zone',
    latitude: 26.8130,
    longitude: 80.8965,
    waterloggingProne: true,
    treeCanopyExposure: false,
  },
  {
    id: 'area-mahanagar',
    areaName: 'Mahanagar – IT Crossing – Nishatganj Zone',
    latitude: 26.8768,
    longitude: 80.9570,
    waterloggingProne: true,
    treeCanopyExposure: true,
  },
  {
    id: 'area-indiranagar',
    areaName: 'Indira Nagar & Munshi Pulia Ring Road Zone',
    latitude: 26.8825,
    longitude: 80.9960,
    waterloggingProne: false,
    treeCanopyExposure: true,
  },
  {
    id: 'area-chinhat',
    areaName: 'Chinhat & Ayodhya Road (NH-27) Corridor',
    latitude: 26.8810,
    longitude: 81.0550,
    waterloggingProne: false,
    treeCanopyExposure: true,
  },
  {
    id: 'area-jankipuram',
    areaName: 'Jankipuram & Kursi Road Corridor',
    latitude: 26.9235,
    longitude: 80.9520,
    waterloggingProne: false,
    treeCanopyExposure: true,
  },
];

export function predictWaterloggingRisk(
  weather: LucknowWeatherData,
  thresholds: WeatherThresholdsConfig = DEFAULT_WEATHER_THRESHOLDS
): WaterloggingRiskPrediction {
  const rain1hMm = Number(
    Math.max(weather.current.rainMm, weather.current.precipitationMm).toFixed(1)
  );
  const rain3hAccumulatedMm = Number(
    Math.max(weather.rain3hAccumulatedMm, weather.peakRain3hNext6hMm).toFixed(1)
  );

  let level: WaterloggingRiskLevel = 'NONE';
  if (rain3hAccumulatedMm >= thresholds.waterloggingRain3hVeryHighMm) {
    level = 'VERY_HIGH';
  } else if (rain1hMm >= thresholds.waterloggingRain1hHighMm) {
    level = 'HIGH';
  } else if (rain1hMm >= thresholds.waterloggingRain1hLowMm) {
    level = 'LOW';
  }

  const proneAreasAtElevatedRisk =
    level === 'NONE'
      ? []
      : LUCKNOW_FORECAST_AREAS.filter((a) => a.waterloggingProne).map((a) => a.areaName);

  const labelMap: Record<WaterloggingRiskLevel, string> = {
    NONE: 'Minimal Predicted Waterlogging Risk',
    LOW: 'Predicted Low Waterlogging Risk',
    HIGH: 'Predicted High Waterlogging Risk',
    VERY_HIGH: 'Predicted Very High Waterlogging Risk',
  };

  const summary =
    level === 'NONE'
      ? `Current 1h rain (${rain1hMm} mm) and 3h accumulated rain (${rain3hAccumulatedMm} mm) are below waterlogging thresholds.`
      : `Predicted waterlogging risk based on ${rain1hMm} mm/h rainfall and ${rain3hAccumulatedMm} mm 3-hour accumulation, with elevated sensitivity in low-lying Lucknow underpass corridors.`;

  return {
    level,
    label: labelMap[level],
    rain1hMm,
    rain3hAccumulatedMm,
    proneAreasAtElevatedRisk,
    summary,
    isPredictedEstimate: true,
    disclaimer:
      'Predicted waterlogging risk from weather forecast thresholds only — not confirmed flooding without field or citizen evidence.',
  };
}

export function predictTreeFallRisk(
  weather: LucknowWeatherData,
  thresholds: WeatherThresholdsConfig = DEFAULT_WEATHER_THRESHOLDS
): TreeFallRiskPrediction {
  const windSpeedKmh = Number(weather.current.windSpeedKmh.toFixed(1));
  const windGustsKmh = Number(
    Math.max(weather.current.windGustsKmh, weather.peakWindGustsNext6hKmh).toFixed(1)
  );
  const soilMoisture = Number(weather.current.soilMoisture.toFixed(2));
  const rain1h = Math.max(weather.current.rainMm, weather.current.precipitationMm);
  const heavyRainPresent =
    rain1h >= thresholds.heavyRainForTreeFallMm ||
    weather.rain3hAccumulatedMm >= thresholds.waterloggingRain3hVeryHighMm;
  const highSoilMoisture = soilMoisture >= thresholds.highSoilMoistureThreshold;

  let level: TreeFallRiskLevel = 'NONE';
  if (windGustsKmh >= thresholds.treeFallGustSevereKmh) {
    level = 'SEVERE';
  } else if (windGustsKmh >= thresholds.treeFallGustHighKmh) {
    level = 'HIGH';
  } else if (windGustsKmh >= thresholds.treeFallGustModerateKmh) {
    level = 'MODERATE';
  } else if (windGustsKmh >= thresholds.treeFallGustLowKmh) {
    level = 'LOW';
  }

  // Increase risk tier when heavy rainfall or high soil moisture softens root anchorage
  if (level !== 'NONE' && (heavyRainPresent || highSoilMoisture)) {
    if (level === 'LOW') level = 'MODERATE';
    else if (level === 'MODERATE') level = 'HIGH';
    else if (level === 'HIGH' && heavyRainPresent && highSoilMoisture) level = 'SEVERE';
  }

  const labelMap: Record<TreeFallRiskLevel, string> = {
    NONE: 'Minimal Wind / Branch Risk',
    LOW: 'Low Tree / Branch Risk',
    MODERATE: 'Moderate Tree / Branch Risk',
    HIGH: 'High Tree / Branch Risk',
    SEVERE: 'Severe Tree / Branch Risk',
  };

  const warning =
    level === 'NONE'
      ? 'Current wind gusts are below branch-hazard thresholds across Lucknow avenues.'
      : 'Strong wind conditions may increase the risk of falling branches or vulnerable trees.';

  return {
    level,
    label: labelMap[level],
    windSpeedKmh,
    windGustsKmh,
    soilMoisture,
    highSoilMoisture,
    heavyRainPresent,
    warning,
    isPredictedEstimate: true,
    disclaimer:
      'Weather-based risk estimate using wind gusts, rainfall, and topsoil moisture — not a tree-level structural inspection.',
  };
}

export function evaluateRoadSafety(params: {
  weather: LucknowWeatherData;
  issues: CivicIssue[];
  potholes: PotholeRecord[];
  thresholds?: WeatherThresholdsConfig;
}): RoadSafetyAssessment {
  const thresholds = params.thresholds || DEFAULT_WEATHER_THRESHOLDS;
  const waterlogging = predictWaterloggingRisk(params.weather, thresholds);
  const treeFall = predictTreeFallRisk(params.weather, thresholds);

  const wlPointsMap: Record<WaterloggingRiskLevel, number> = {
    NONE: 0,
    LOW: 12,
    HIGH: 23,
    VERY_HIGH: 30,
  };
  const tfPointsMap: Record<TreeFallRiskLevel, number> = {
    NONE: 0,
    LOW: 10,
    MODERATE: 18,
    HIGH: 24,
    SEVERE: 30,
  };

  const waterloggingPoints = wlPointsMap[waterlogging.level];
  const treeFallPoints = tfPointsMap[treeFall.level];

  const rainFactor = Math.min(8, Math.round((waterlogging.rain1hMm / 25) * 8));
  const gustFactor = Math.min(7, Math.round((treeFall.windGustsKmh / 85) * 7));
  const weatherIntensityPoints = rainFactor + gustFactor;

  const openIssues = params.issues.filter((i) => i.status !== 'RESOLVED' && i.status !== 'REJECTED');
  const openPotholesTable = params.potholes.filter(
    (p) => p.status !== 'Resolved' && p.status !== 'Rejected'
  );
  const issuePotholes = openIssues.filter((i) => i.category === 'POTHOLE');
  const activePotholesCount = issuePotholes.length + openPotholesTable.length;
  const activeRoadDamageCount = openIssues.filter((i) =>
    ['ROAD_DAMAGE', 'OPEN_MANHOLE', 'ROAD_CONSTRUCTION'].includes(i.category)
  ).length;
  const activeComplaintsCount = openIssues.length;

  const potholePoints = Math.min(10, Math.round(activePotholesCount * 0.5));
  const roadDamagePoints = Math.min(8, activeRoadDamageCount * 2);
  const citizenComplaintPoints = Math.min(7, Math.round(activeComplaintsCount * 0.45));

  const score = Math.min(
    100,
    Math.max(
      0,
      waterloggingPoints +
        treeFallPoints +
        weatherIntensityPoints +
        potholePoints +
        roadDamagePoints +
        citizenComplaintPoints
    )
  );

  let band: RoadSafetyBand = 'SAFE';
  let bandLabel = 'Safe conditions';
  if (score >= 76) {
    band = 'HIGH';
    bandLabel = 'High risk';
  } else if (score >= 51) {
    band = 'MODERATE';
    bandLabel = 'Moderate risk';
  } else if (score >= 26) {
    band = 'LOW';
    bandLabel = 'Low risk';
  }

  const alerts: RoadSafetyAlert[] = [];
  if (waterlogging.level !== 'NONE') {
    alerts.push({
      id: 'alert-waterlogging',
      title: 'Potential waterlogging ahead',
      detail: `${waterlogging.label} (${waterlogging.rain1hMm} mm/h, ${waterlogging.rain3hAccumulatedMm} mm 3h accumulated). Expect slower drainage in underpass stretches.`,
      severity: waterlogging.level === 'LOW' ? 'LOW' : 'HIGH',
      category: 'WATERLOGGING',
    });
  }

  if (treeFall.level !== 'NONE') {
    alerts.push({
      id: 'alert-treefall',
      title: 'Strong wind: falling branch risk',
      detail: `${treeFall.warning} Peak gusts: ${treeFall.windGustsKmh} km/h.`,
      severity:
        treeFall.level === 'LOW'
          ? 'LOW'
          : treeFall.level === 'MODERATE'
          ? 'MODERATE'
          : 'HIGH',
      category: 'TREE_FALL',
    });
  }

  if (
    waterlogging.level === 'HIGH' ||
    waterlogging.level === 'VERY_HIGH' ||
    treeFall.level === 'HIGH' ||
    treeFall.level === 'SEVERE'
  ) {
    alerts.push({
      id: 'alert-driving',
      title: 'Unsafe driving conditions',
      detail:
        'Reduced braking traction, pooling around potholes, and crosswind gusts increase two-wheeler and commuter risk.',
      severity: 'HIGH',
      category: 'DRIVING_SAFETY',
    });
  }

  if (treeFall.level === 'MODERATE' || treeFall.level === 'HIGH' || treeFall.level === 'SEVERE') {
    alerts.push({
      id: 'alert-obstruction',
      title: 'Possible road obstruction',
      detail:
        'Watch for fallen branches, debris, or water-concealed road cuts along tree-lined Lucknow corridors.',
      severity: treeFall.level === 'MODERATE' ? 'MODERATE' : 'HIGH',
      category: 'OBSTRUCTION',
    });
  }

  if (activePotholesCount + activeRoadDamageCount >= 5) {
    alerts.push({
      id: 'alert-multi-hazard',
      title: 'Multiple hazards reported in this area',
      detail: `${activePotholesCount} active pothole reports and ${activeRoadDamageCount} road damage/manhole/construction alerts are open across Lucknow.`,
      severity: waterlogging.level !== 'NONE' ? 'HIGH' : 'MODERATE',
      category: 'MULTI_HAZARD',
    });
  }

  if (alerts.length === 0) {
    alerts.push({
      id: 'alert-clear',
      title: 'Normal road weather conditions',
      detail: 'No weather-triggered waterlogging or wind-gust hazards predicted at this time.',
      severity: 'INFO',
      category: 'DRIVING_SAFETY',
    });
  }

  return {
    score,
    band,
    bandLabel,
    alerts,
    contributors: {
      waterloggingPoints,
      treeFallPoints,
      weatherIntensityPoints,
      potholePoints,
      roadDamagePoints,
      citizenComplaintPoints,
    },
    activePotholesCount,
    activeRoadDamageCount,
    activeComplaintsCount,
    evaluatedAtIst: params.weather.fetchedAtIst,
    isEstimatedScore: true,
    disclaimer:
      'Estimated road safety score combining forecast weather predictions and CityPulse reports — not an official government road safety rating.',
  };
}

function mapWaterloggingTier(level: WaterloggingRiskLevel, prone: boolean): MapRiskTier | null {
  if (level === 'VERY_HIGH') return 'HIGH';
  if (level === 'HIGH') return prone ? 'HIGH' : 'MODERATE';
  if (level === 'LOW') return prone ? 'MODERATE' : 'LOW';
  return null;
}

function mapTreeFallTier(level: TreeFallRiskLevel): MapRiskTier | null {
  if (level === 'SEVERE' || level === 'HIGH') return 'HIGH';
  if (level === 'MODERATE') return 'MODERATE';
  if (level === 'LOW') return 'LOW';
  return null;
}

function higherTier(a: MapRiskTier | null, b: MapRiskTier | null): MapRiskTier | null {
  const rank: Record<MapRiskTier, number> = { LOW: 1, MODERATE: 2, HIGH: 3 };
  if (!a) return b;
  if (!b) return a;
  return rank[a] >= rank[b] ? a : b;
}

/**
 * Generates forecast-area-level predicted hazard markers across Lucknow zones.
 * Never invents street-level locations from city-wide weather data.
 */
export function buildPredictedHazardMarkers(
  weather: LucknowWeatherData,
  thresholds: WeatherThresholdsConfig = DEFAULT_WEATHER_THRESHOLDS
): PredictedHazardMarker[] {
  const waterlogging = predictWaterloggingRisk(weather, thresholds);
  const treeFall = predictTreeFallRisk(weather, thresholds);
  const sourceLabel: 'Open-Meteo' | 'Demo Data' = weather.isDemoData ? 'Demo Data' : 'Open-Meteo';
  const weatherSummary = `Rain: ${waterlogging.rain1hMm} mm/h (3h: ${waterlogging.rain3hAccumulatedMm} mm) · Gusts: ${treeFall.windGustsKmh} km/h · Soil moisture: ${treeFall.soilMoisture}`;

  const markers: PredictedHazardMarker[] = [];

  for (const area of LUCKNOW_FORECAST_AREAS) {
    const wlTier = mapWaterloggingTier(waterlogging.level, area.waterloggingProne);
    const tfTier = area.treeCanopyExposure ? mapTreeFallTier(treeFall.level) : null;
    const effectiveTier = higherTier(wlTier, tfTier);

    if (!effectiveTier) continue;

    let hazardType: PredictedHazardMarker['hazardType'] = 'Predicted Waterlogging Risk';
    if (wlTier && tfTier) {
      hazardType = 'Combined Weather Road Risk';
    } else if (tfTier) {
      hazardType = 'Predicted Tree / Branch Risk';
    }

    markers.push({
      id: `pred-${area.id}`,
      hazardType,
      areaName: area.areaName,
      latitude: area.latitude,
      longitude: area.longitude,
      riskLevel: effectiveTier,
      weatherDataSummary: weatherSummary,
      predictionTimestampIst: weather.fetchedAtIst,
      source: sourceLabel,
      verificationStatus: 'Predicted (Unverified)',
      isDemoData: weather.isDemoData,
      isWaterloggingProneArea: area.waterloggingProne,
    });
  }

  return markers;
}
