import { DailyWeatherPoint, HourlyWeatherPoint, LucknowWeatherData } from '../types/weatherSafety';

export const LUCKNOW_OPEN_METEO_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=26.8467&longitude=80.9462&hourly=rain,precipitation,precipitation_probability,showers,wind_speed_10m,wind_gusts_10m,relative_humidity_2m,soil_moisture_0_to_7cm,temperature_2m,weather_code&daily=precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max&timezone=Asia%2FKolkata&forecast_days=7';

export function formatIstTimestamp(dateInput: Date | string): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date) + ' IST';
}

export function formatIstHourLabel(isoLocalOrUtc: string): string {
  // Open-Meteo with timezone=Asia%2FKolkata returns "YYYY-MM-DDTHH:MM" in IST
  const match = isoLocalOrUtc.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (match) {
    return `${match[1].slice(5)} ${match[2]}`;
  }
  const d = new Date(isoLocalOrUtc);
  if (Number.isNaN(d.getTime())) return isoLocalOrUtc;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export function formatIstDateLabel(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00+05:30`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).format(d);
}

export function describeWmoWeatherCode(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code === 1) return 'Mainly Clear';
  if (code === 2) return 'Partly Cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Fog / Mist';
  if (code >= 51 && code <= 55) return 'Drizzle';
  if (code === 56 || code === 57) return 'Freezing Drizzle';
  if (code === 61) return 'Light Rain';
  if (code === 63) return 'Moderate Rain';
  if (code === 65) return 'Heavy Rain';
  if (code >= 66 && code <= 67) return 'Freezing Rain';
  if (code >= 80 && code <= 82) return 'Rain Showers';
  if (code === 95) return 'Thunderstorm';
  if (code === 96 || code === 99) return 'Severe Thunderstorm & Squalls';
  return `Weather Code ${code}`;
}

function getCurrentIstHourPrefix(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const hr = map.hour === '24' ? '00' : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hr}`;
}

function safeNumber(arr: unknown[] | undefined, idx: number, fallback = 0): number {
  if (!Array.isArray(arr)) return fallback;
  const val = Number(arr[idx]);
  return Number.isFinite(val) ? val : fallback;
}

interface OpenMeteoRawResponse {
  latitude?: number;
  longitude?: number;
  hourly?: {
    time?: string[];
    rain?: Array<number | null>;
    precipitation?: Array<number | null>;
    precipitation_probability?: Array<number | null>;
    showers?: Array<number | null>;
    wind_speed_10m?: Array<number | null>;
    wind_gusts_10m?: Array<number | null>;
    relative_humidity_2m?: Array<number | null>;
    soil_moisture_0_to_7cm?: Array<number | null>;
    temperature_2m?: Array<number | null>;
    weather_code?: Array<number | null>;
  };
  daily?: {
    time?: string[];
    precipitation_sum?: Array<number | null>;
    precipitation_probability_max?: Array<number | null>;
    wind_speed_10m_max?: Array<number | null>;
    wind_gusts_10m_max?: Array<number | null>;
  };
}

export function normalizeOpenMeteoPayload(raw: OpenMeteoRawResponse, now: Date = new Date()): LucknowWeatherData {
  const times = Array.isArray(raw.hourly?.time) ? raw.hourly!.time! : [];
  if (times.length === 0) {
    throw new Error('Open-Meteo returned an empty hourly forecast for Lucknow.');
  }

  const hourly: HourlyWeatherPoint[] = times.map((t, idx) => {
    const rainMm = safeNumber(raw.hourly?.rain, idx, 0);
    const showersMm = safeNumber(raw.hourly?.showers, idx, 0);
    const precipitationMm = safeNumber(raw.hourly?.precipitation, idx, rainMm + showersMm);
    const weatherCode = safeNumber(raw.hourly?.weather_code, idx, 0);
    return {
      timeIso: t,
      timeLabelIst: formatIstHourLabel(t),
      rainMm,
      precipitationMm,
      precipitationProbability: safeNumber(raw.hourly?.precipitation_probability, idx, 0),
      showersMm,
      windSpeedKmh: safeNumber(raw.hourly?.wind_speed_10m, idx, 0),
      windGustsKmh: safeNumber(raw.hourly?.wind_gusts_10m, idx, 0),
      relativeHumidity: safeNumber(raw.hourly?.relative_humidity_2m, idx, 0),
      soilMoisture: safeNumber(raw.hourly?.soil_moisture_0_to_7cm, idx, 0.2),
      temperatureC: safeNumber(raw.hourly?.temperature_2m, idx, 29),
      weatherCode,
      weatherLabel: describeWmoWeatherCode(weatherCode),
    };
  });

  const prefix = getCurrentIstHourPrefix(now);
  let currentIndex = hourly.findIndex((h) => h.timeIso.startsWith(prefix));
  if (currentIndex < 0) currentIndex = 0;

  const current = hourly[currentIndex];
  const windowStart = Math.max(0, currentIndex - 2);
  const rain3hAccumulatedMm = Number(
    hourly
      .slice(windowStart, currentIndex + 1)
      .reduce((sum, h) => sum + Math.max(h.rainMm, h.precipitationMm), 0)
      .toFixed(1)
  );

  const next6h = hourly.slice(currentIndex, Math.min(hourly.length, currentIndex + 6));
  const peakRain1hNext6hMm = Number(
    Math.max(...next6h.map((h) => Math.max(h.rainMm, h.precipitationMm)), 0).toFixed(1)
  );

  let peakRain3hNext6hMm = rain3hAccumulatedMm;
  for (let i = currentIndex; i < Math.min(hourly.length, currentIndex + 6); i += 1) {
    const s = Math.max(0, i - 2);
    const acc = hourly.slice(s, i + 1).reduce((sum, h) => sum + Math.max(h.rainMm, h.precipitationMm), 0);
    if (acc > peakRain3hNext6hMm) peakRain3hNext6hMm = Number(acc.toFixed(1));
  }

  const peakWindGustsNext6hKmh = Number(
    Math.max(...next6h.map((h) => h.windGustsKmh), current.windGustsKmh).toFixed(1)
  );

  const dailyTimes = Array.isArray(raw.daily?.time) ? raw.daily!.time! : [];
  const daily: DailyWeatherPoint[] = dailyTimes.map((d, idx) => ({
    dateIso: d,
    dateLabelIst: formatIstDateLabel(d),
    precipitationSumMm: safeNumber(raw.daily?.precipitation_sum, idx, 0),
    precipitationProbabilityMax: safeNumber(raw.daily?.precipitation_probability_max, idx, 0),
    windSpeedMaxKmh: safeNumber(raw.daily?.wind_speed_10m_max, idx, 0),
    windGustsMaxKmh: safeNumber(raw.daily?.wind_gusts_10m_max, idx, 0),
  }));

  return {
    source: 'OPEN_METEO',
    isDemoData: false,
    latitude: typeof raw.latitude === 'number' ? raw.latitude : 26.8467,
    longitude: typeof raw.longitude === 'number' ? raw.longitude : 80.9462,
    timezone: 'Asia/Kolkata',
    fetchedAtIso: now.toISOString(),
    fetchedAtIst: formatIstTimestamp(now),
    currentIndex,
    current,
    rain3hAccumulatedMm,
    peakRain1hNext6hMm,
    peakRain3hNext6hMm,
    peakWindGustsNext6hKmh,
    hourly,
    daily,
  };
}

export async function fetchLucknowOpenMeteoWeather(signal?: AbortSignal): Promise<LucknowWeatherData> {
  const response = await fetch(LUCKNOW_OPEN_METEO_URL, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Open-Meteo API error (${response.status}): Unable to fetch Lucknow weather forecast.`);
  }

  const payload = (await response.json()) as OpenMeteoRawResponse;
  return normalizeOpenMeteoPayload(payload, new Date());
}
