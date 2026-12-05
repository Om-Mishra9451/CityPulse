import { NominatimAddressResult, OverpassRoadWay } from '../types/civicIntelligence';

export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const LUCKNOW_LOCALITY_COORDS: Array<{ name: string; lat: number; lng: number }> = [
  { name: 'Hazratganj', lat: 26.8467, lng: 80.9462 },
  { name: 'Gomti Nagar', lat: 26.8548, lng: 80.9964 },
  { name: 'Aliganj', lat: 26.8919, lng: 80.9412 },
  { name: 'Indira Nagar', lat: 26.8794, lng: 80.9935 },
  { name: 'Charbagh', lat: 26.8316, lng: 80.9218 },
  { name: 'Aminabad', lat: 26.8471, lng: 80.9244 },
  { name: 'Alambagh', lat: 26.8142, lng: 80.9016 },
  { name: 'Mahanagar', lat: 26.8758, lng: 80.9589 },
  { name: 'Vikas Nagar', lat: 26.8975, lng: 80.9622 },
  { name: 'Chowk', lat: 26.8669, lng: 80.9097 },
];

export const LUCKNOW_OVERPASS_ENDPOINT = 'https://overpass-api.de/api/interpreter';
export const LUCKNOW_OVERPASS_QUERY =
  '[out:json][timeout:25];(way["highway"](26.75,80.80,26.95,81.05););out center tags;';

const OVERPASS_CACHE_KEY = 'citypulse_lucknow_overpass_roads_v1';
const OVERPASS_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const NOMINATIM_CACHE_PREFIX = 'citypulse_nominatim_v1:';
const NOMINATIM_MIN_INTERVAL_MS = 1100;

let inMemoryRoadsCache: { fetchedAt: number; roads: OverpassRoadWay[] } | null = null;
const inMemoryGeocodeCache = new Map<string, NominatimAddressResult>();
let lastNominatimCallMs = 0;

export const FALLBACK_LUCKNOW_ROADS: OverpassRoadWay[] = [
  { osmId: 101001, name: 'Mahatma Gandhi Marg (Hazratganj)', highwayType: 'primary', surface: 'asphalt', lanes: '4', centerLat: 26.8467, centerLon: 80.9462, localityHint: 'Hazratganj', source: 'Fallback Lucknow Network' },
  { osmId: 101002, name: 'Vidhan Sabha Marg', highwayType: 'primary', surface: 'asphalt', lanes: '4', centerLat: 26.8422, centerLon: 80.9421, localityHint: 'Hazratganj', source: 'Fallback Lucknow Network' },
  { osmId: 101003, name: 'Shaheed Path', highwayType: 'trunk', surface: 'asphalt', lanes: '6', centerLat: 26.8095, centerLon: 80.9852, localityHint: 'Gomti Nagar', source: 'Fallback Lucknow Network' },
  { osmId: 101004, name: 'Lohia Path (Gomti Nagar)', highwayType: 'primary', surface: 'asphalt', lanes: '6', centerLat: 26.8548, centerLon: 80.9964, localityHint: 'Gomti Nagar', source: 'Fallback Lucknow Network' },
  { osmId: 101005, name: 'Sitapur Road (Aliganj)', highwayType: 'trunk', surface: 'asphalt', lanes: '4', centerLat: 26.8919, centerLon: 80.9412, localityHint: 'Aliganj', source: 'Fallback Lucknow Network' },
  { osmId: 101006, name: 'Faizabad Road (Indira Nagar)', highwayType: 'trunk', surface: 'asphalt', lanes: '4', centerLat: 26.8794, centerLon: 80.9935, localityHint: 'Indira Nagar', source: 'Fallback Lucknow Network' },
  { osmId: 101007, name: 'Station Road (Charbagh)', highwayType: 'primary', surface: 'asphalt', lanes: '4', centerLat: 26.8316, centerLon: 80.9218, localityHint: 'Charbagh', source: 'Fallback Lucknow Network' },
  { osmId: 101008, name: 'Latouche Road (Aminabad)', highwayType: 'secondary', surface: 'asphalt', lanes: '2', centerLat: 26.8471, centerLon: 80.9244, localityHint: 'Aminabad', source: 'Fallback Lucknow Network' },
  { osmId: 101009, name: 'Kanpur Road (Alambagh)', highwayType: 'trunk', surface: 'asphalt', lanes: '4', centerLat: 26.8142, centerLon: 80.9016, localityHint: 'Alambagh', source: 'Fallback Lucknow Network' },
  { osmId: 101010, name: 'Gol Market Road (Mahanagar)', highwayType: 'secondary', surface: 'asphalt', lanes: '2', centerLat: 26.8758, centerLon: 80.9589, localityHint: 'Mahanagar', source: 'Fallback Lucknow Network' },
  { osmId: 101011, name: 'Tedhi Pulia Ring Road (Vikas Nagar)', highwayType: 'primary', surface: 'asphalt', lanes: '4', centerLat: 26.8975, centerLon: 80.9622, localityHint: 'Vikas Nagar', source: 'Fallback Lucknow Network' },
  { osmId: 101012, name: 'Victoria Street (Chowk)', highwayType: 'secondary', surface: 'paved', lanes: '2', centerLat: 26.8669, centerLon: 80.9097, localityHint: 'Chowk', source: 'Fallback Lucknow Network' },
];

export function inferLucknowLocalityHint(lat: number, lon: number): string {
  let closestName = 'Hazratganj';
  let minDistance = Infinity;
  for (const loc of LUCKNOW_LOCALITY_COORDS) {
    const d = haversineMeters(lat, lon, loc.lat, loc.lng);
    if (d < minDistance) {
      minDistance = d;
      closestName = loc.name;
    }
  }
  return closestName;
}

interface OverpassRawElement {
  id: number;
  type: string;
  center?: { lat: number; lon: number };
  tags?: {
    name?: string;
    highway?: string;
    surface?: string;
    lanes?: string;
  };
}

export function normalizeOverpassElements(elements: OverpassRawElement[]): OverpassRoadWay[] {
  const seenNames = new Set<string>();
  const roads: OverpassRoadWay[] = [];

  for (const el of elements) {
    if (!el.center || !el.tags?.highway) continue;
    const rawName = el.tags.name?.trim();
    if (!rawName) continue;

    // Prioritize arterial/collector roads to keep UI & map readable
    const hw = el.tags.highway;
    const key = `${rawName.toLowerCase()}::${hw}`;
    if (seenNames.has(key)) continue;
    seenNames.add(key);

    roads.push({
      osmId: el.id,
      name: rawName,
      highwayType: hw,
      surface: el.tags.surface,
      lanes: el.tags.lanes,
      centerLat: el.center.lat,
      centerLon: el.center.lon,
      localityHint: inferLucknowLocalityHint(el.center.lat, el.center.lon),
      source: 'OpenStreetMap Overpass',
    });

    if (roads.length >= 160) break;
  }

  return roads;
}

export async function fetchLucknowRoadNetwork(options?: {
  forceRefresh?: boolean;
  signal?: AbortSignal;
}): Promise<{ roads: OverpassRoadWay[]; fromCache: boolean; usedFallback: boolean; error?: string }> {
  const now = Date.now();
  if (!options?.forceRefresh && inMemoryRoadsCache && now - inMemoryRoadsCache.fetchedAt < OVERPASS_CACHE_TTL_MS) {
    return { roads: inMemoryRoadsCache.roads, fromCache: true, usedFallback: false };
  }

  if (!options?.forceRefresh && typeof localStorage !== 'undefined') {
    try {
      const cachedRaw = localStorage.getItem(OVERPASS_CACHE_KEY);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as { fetchedAt: number; roads: OverpassRoadWay[] };
        if (Array.isArray(parsed.roads) && parsed.roads.length > 0 && now - parsed.fetchedAt < OVERPASS_CACHE_TTL_MS) {
          inMemoryRoadsCache = parsed;
          return { roads: parsed.roads, fromCache: true, usedFallback: false };
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  try {
    const res = await fetch(LUCKNOW_OVERPASS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        Accept: 'application/json',
      },
      body: `data=${encodeURIComponent(LUCKNOW_OVERPASS_QUERY)}`,
      signal: options?.signal,
    });

    if (!res.ok) {
      throw new Error(`Overpass API returned ${res.status}`);
    }

    const payload = (await res.json()) as { elements?: OverpassRawElement[] };
    const normalized = normalizeOverpassElements(payload.elements || []);
    const finalRoads = normalized.length > 0 ? normalized : FALLBACK_LUCKNOW_ROADS;

    inMemoryRoadsCache = { fetchedAt: now, roads: finalRoads };
    if (typeof localStorage !== 'undefined' && normalized.length > 0) {
      try {
        localStorage.setItem(OVERPASS_CACHE_KEY, JSON.stringify(inMemoryRoadsCache));
      } catch {
        // ignore quota errors
      }
    }

    return {
      roads: finalRoads,
      fromCache: false,
      usedFallback: normalized.length === 0,
    };
  } catch (err) {
    return {
      roads: FALLBACK_LUCKNOW_ROADS,
      fromCache: false,
      usedFallback: true,
      error: err instanceof Error ? err.message : 'Overpass API unreachable; using cached Lucknow road network.',
    };
  }
}

export function findNearestLucknowRoad(
  lat: number,
  lon: number,
  roads: OverpassRoadWay[] = FALLBACK_LUCKNOW_ROADS
): { road: OverpassRoadWay | null; distanceMeters: number } {
  let best: OverpassRoadWay | null = null;
  let minMeters = Infinity;
  for (const r of roads) {
    const d = haversineMeters(lat, lon, r.centerLat, r.centerLon);
    if (d < minMeters) {
      minMeters = d;
      best = r;
    }
  }
  return {
    road: best,
    distanceMeters: Number.isFinite(minMeters) ? Math.round(minMeters) : 0,
  };
}

export async function reverseGeocodeLucknow(
  lat: number,
  lon: number,
  signal?: AbortSignal
): Promise<NominatimAddressResult> {
  const roundedKey = `${lat.toFixed(4)},${lon.toFixed(4)}`;
  const cachedMem = inMemoryGeocodeCache.get(roundedKey);
  if (cachedMem) {
    return { ...cachedMem, cached: true };
  }

  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(`${NOMINATIM_CACHE_PREFIX}${roundedKey}`);
      if (raw) {
        const parsed = JSON.parse(raw) as NominatimAddressResult;
        inMemoryGeocodeCache.set(roundedKey, parsed);
        return { ...parsed, cached: true };
      }
    } catch {
      // ignore storage errors
    }
  }

  // Throttle live Nominatim requests to respect usage policy (~1 req/sec)
  const now = Date.now();
  const waitMs = NOMINATIM_MIN_INTERVAL_MS - (now - lastNominatimCallMs);
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  lastNominatimCallMs = Date.now();

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&zoom=18&addressdetails=1`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal,
    });

    if (!res.ok) {
      throw new Error(`Nominatim API returned ${res.status}`);
    }

    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        road?: string;
        suburb?: string;
        neighbourhood?: string;
        city?: string;
        town?: string;
        postcode?: string;
      };
    };

    const result: NominatimAddressResult = {
      displayName: data.display_name || `${inferLucknowLocalityHint(lat, lon)}, Lucknow, Uttar Pradesh`,
      road: data.address?.road || null,
      suburb: data.address?.suburb || data.address?.neighbourhood || inferLucknowLocalityHint(lat, lon),
      city: data.address?.city || data.address?.town || 'Lucknow',
      postcode: data.address?.postcode || null,
      latitude: lat,
      longitude: lon,
      source: 'Nominatim Live',
      cached: false,
    };

    inMemoryGeocodeCache.set(roundedKey, result);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(`${NOMINATIM_CACHE_PREFIX}${roundedKey}`, JSON.stringify(result));
      } catch {
        // ignore quota errors
      }
    }
    return result;
  } catch {
    const locality = inferLucknowLocalityHint(lat, lon);
    const nearest = findNearestLucknowRoad(lat, lon);
    return {
      displayName: `${nearest.road?.name || locality}, ${locality}, Lucknow, Uttar Pradesh`,
      road: nearest.road?.name || null,
      suburb: locality,
      city: 'Lucknow',
      postcode: '226001',
      latitude: lat,
      longitude: lon,
      source: 'Local Lucknow Geocode Fallback',
      cached: false,
    };
  }
}
