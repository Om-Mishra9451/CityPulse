import {
  DailyWeatherPoint,
  HourlyWeatherPoint,
  LucknowWeatherData,
  WeatherScenarioId,
} from '../types/weatherSafety';
import {
  describeWmoWeatherCode,
  formatIstDateLabel,
  formatIstHourLabel,
  formatIstTimestamp,
} from '../services/weatherApiClient';

export interface DemoWeatherScenarioMeta {
  id: WeatherScenarioId;
  label: string;
  shortTag: string;
  summary: string;
}

export const DEMO_WEATHER_SCENARIOS: DemoWeatherScenarioMeta[] = [
  {
    id: 'HEAVY_RAIN',
    label: 'Scenario A — Heavy Rain',
    shortTag: '20 mm/hr · 35 mm 3h',
    summary: 'Heavy Lucknow monsoon spell (20 mm/h, 35 mm 3h accumulated) triggering high waterlogging risk.',
  },
  {
    id: 'STRONG_WIND',
    label: 'Scenario B — Strong Wind',
    shortTag: '45 km/h · 65 km/h gusts',
    summary: 'Gale-force wind gusts (65 km/h) raising branch-breaking and tree-fall risk across avenues.',
  },
  {
    id: 'EXTREME_WEATHER',
    label: 'Scenario C — Extreme Weather',
    shortTag: '25 mm/hr · 85 km/h gusts',
    summary: 'Severe thunderstorm squall with 25 mm/h rain, 85 km/h gusts, and saturated soil moisture.',
  },
  {
    id: 'NORMAL',
    label: 'Scenario D — Normal Weather',
    shortTag: '0 mm · 12 km/h gusts',
    summary: 'Clear, calm Lucknow weather (0 mm rain, 12 km/h gusts) with minimal weather road risk.',
  },
];

function getIstBaseHour(now: Date = new Date()): Date {
  // Align to the top of the current hour
  const d = new Date(now);
  d.setMinutes(0, 0, 0);
  return d;
}

function toIstIsoString(d: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const hr = map.hour === '24' ? '00' : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hr}:${map.minute}`;
}

function toIstDateString(d: Date): string {
  return toIstIsoString(d).slice(0, 10);
}

export function buildDemoWeatherDataset(
  scenarioId: WeatherScenarioId,
  now: Date = new Date()
): LucknowWeatherData {
  const meta = DEMO_WEATHER_SCENARIOS.find((s) => s.id === scenarioId) || DEMO_WEATHER_SCENARIOS[0];
  const baseHour = getIstBaseHour(now);

  // Build 24 hours starting 2 hours ago so rolling 3-hour window at index 2 is exact
  const hourlySpecs: Record<
    WeatherScenarioId,
    {
      prev2Rain: number;
      prev1Rain: number;
      curRain: number;
      prob: number;
      wind: number;
      gust: number;
      humidity: number;
      soil: number;
      code: number;
    }
  > = {
    HEAVY_RAIN: {
      prev2Rain: 7,
      prev1Rain: 8,
      curRain: 20, // 7 + 8 + 20 = 35 mm 3-hour accumulated
      prob: 95,
      wind: 22,
      gust: 28,
      humidity: 93,
      soil: 0.38,
      code: 65,
    },
    STRONG_WIND: {
      prev2Rain: 1,
      prev1Rain: 1,
      curRain: 2,
      prob: 45,
      wind: 45,
      gust: 65,
      humidity: 66,
      soil: 0.26,
      code: 3,
    },
    EXTREME_WEATHER: {
      prev2Rain: 10,
      prev1Rain: 12,
      curRain: 25, // 10 + 12 + 25 = 47 mm 3-hour accumulated
      prob: 98,
      wind: 56,
      gust: 85,
      humidity: 96,
      soil: 0.44,
      code: 99,
    },
    NORMAL: {
      prev2Rain: 0,
      prev1Rain: 0,
      curRain: 0,
      prob: 5,
      wind: 8,
      gust: 12,
      humidity: 48,
      soil: 0.16,
      code: 1,
    },
  };

  const cfg = cfgForScenario(hourlySpecs, scenarioId);
  const hourly: HourlyWeatherPoint[] = [];

  for (let offset = -2; offset < 22; offset += 1) {
    const dt = new Date(baseHour.getTime() + offset * 3600_000);
    const iso = toIstIsoString(dt);

    let rain = cfg.curRain;
    let wind = cfg.wind;
    let gust = cfg.gust;
    let prob = cfg.prob;
    let soil = cfg.soil;
    let code = cfg.code;

    if (offset === -2) {
      rain = cfg.prev2Rain;
      wind = Math.max(6, Math.round(cfg.wind * 0.78));
      gust = Math.max(10, Math.round(cfg.gust * 0.78));
    } else if (offset === -1) {
      rain = cfg.prev1Rain;
      wind = Math.max(6, Math.round(cfg.wind * 0.9));
      gust = Math.max(11, Math.round(cfg.gust * 0.9));
    } else if (offset > 0) {
      const decay = Math.max(0.2, 1 - offset * 0.09);
      rain = Number((cfg.curRain * decay).toFixed(1));
      wind = Math.max(6, Math.round(cfg.wind * (0.65 + 0.35 * decay)));
      gust = Math.max(10, Math.round(cfg.gust * (0.65 + 0.35 * decay)));
      prob = Math.max(5, Math.round(cfg.prob * (0.55 + 0.45 * decay)));
      soil = Number(Math.max(0.14, cfg.soil - offset * 0.004).toFixed(2));
      if (scenarioId === 'NORMAL') {
        rain = 0;
        prob = 5;
      }
      if (offset > 6 && rain < 1) code = 2;
    }

    hourly.push({
      timeIso: iso,
      timeLabelIst: formatIstHourLabel(iso),
      rainMm: rain,
      precipitationMm: rain,
      precipitationProbability: prob,
      showersMm: Number((rain * 0.25).toFixed(1)),
      windSpeedKmh: wind,
      windGustsKmh: gust,
      relativeHumidity: cfg.humidity,
      soilMoisture: soil,
      temperatureC: scenarioId === 'EXTREME_WEATHER' ? 27 : scenarioId === 'HEAVY_RAIN' ? 28 : scenarioId === 'STRONG_WIND' ? 31 : 33,
      weatherCode: code,
      weatherLabel: describeWmoWeatherCode(code),
    });
  }

  const currentIndex = 2;
  const current = hourly[currentIndex];
  const rain3hAccumulatedMm = Number(
    (hourly[0].rainMm + hourly[1].rainMm + hourly[2].rainMm).toFixed(1)
  );
  const next6h = hourly.slice(currentIndex, currentIndex + 6);
  const peakRain1hNext6hMm = Number(Math.max(...next6h.map((h) => h.rainMm)).toFixed(1));
  const peakWindGustsNext6hKmh = Number(Math.max(...next6h.map((h) => h.windGustsKmh)).toFixed(1));

  const daily: DailyWeatherPoint[] = Array.from({ length: 7 }).map((_, dayIdx) => {
    const dt = new Date(baseHour.getTime() + dayIdx * 86_400_000);
    const dateIso = toIstDateString(dt);
    const factor = dayIdx === 0 ? 1 : Math.max(0.18, 0.85 - dayIdx * 0.14);
    const dailyRain =
      scenarioId === 'NORMAL'
        ? dayIdx === 3
          ? 1.2
          : 0
        : Number(((rain3hAccumulatedMm * 1.45) * factor).toFixed(1));
    const dailyGust =
      dayIdx === 0 ? cfg.gust : Math.max(12, Math.round(cfg.gust * (0.5 + 0.4 * factor)));
    const dailyProb =
      scenarioId === 'NORMAL' ? 10 : Math.min(98, Math.max(15, Math.round(cfg.prob * factor)));

    return {
      dateIso,
      dateLabelIst: formatIstDateLabel(dateIso),
      precipitationSumMm: dailyRain,
      precipitationProbabilityMax: dailyProb,
      windSpeedMaxKmh: Math.max(8, Math.round(dailyGust * 0.68)),
      windGustsMaxKmh: dailyGust,
    };
  });

  return {
    source: 'DEMO_DATA',
    isDemoData: true,
    scenarioId,
    scenarioLabel: meta.label,
    latitude: 26.8467,
    longitude: 80.9462,
    timezone: 'Asia/Kolkata',
    fetchedAtIso: now.toISOString(),
    fetchedAtIst: formatIstTimestamp(now),
    currentIndex,
    current,
    rain3hAccumulatedMm,
    peakRain1hNext6hMm,
    peakRain3hNext6hMm: rain3hAccumulatedMm,
    peakWindGustsNext6hKmh,
    hourly,
    daily,
  };
}

function cfgForScenario<T>(record: Record<WeatherScenarioId, T>, id: WeatherScenarioId): T {
  return record[id];
}
