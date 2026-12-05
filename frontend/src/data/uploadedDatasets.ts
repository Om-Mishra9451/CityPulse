import { CityZone, CivicIssue } from '../types/citypulse';

export interface RoadAccidentStat {
  roadCategory: string;
  accidents2016: number;
  accidentShare2016: number;
  killed2016: number;
  killedShare2016: number;
  injured2016: number;
  injuredShare2016: number;
  accidents2017: number;
  accidentShare2017: number;
  killed2017: number;
  killedShare2017: number;
  injured2017: number;
  injuredShare2017: number;
}

export interface KamarTodRawFeature {
  id: number;
  lat: number;
  lng: number;
  roadType: string;
  roadName: string;
  severityNum: 1 | 2 | 3;
  status: string;
  upvotes: number;
  photoCount: number;
  firstReported: string;
  lastReported: string;
  url: string;
}

// Source: Uploaded CSV (media_1796363938163_f26e2cbf.csv) — India Road Accidents 2016–2017
export const INDIA_ROAD_ACCIDENT_STATS: RoadAccidentStat[] = [
  {
    roadCategory: 'National Highways',
    accidents2016: 142359,
    accidentShare2016: 29.6,
    killed2016: 52075,
    killedShare2016: 34.5,
    injured2016: 146286,
    injuredShare2016: 29.6,
    accidents2017: 141466,
    accidentShare2017: 30.4,
    killed2017: 53181,
    killedShare2017: 36.0,
    injured2017: 142622,
    injuredShare2017: 30.3,
  },
  {
    roadCategory: 'State Highways',
    accidents2016: 121655,
    accidentShare2016: 25.3,
    killed2016: 42067,
    killedShare2016: 27.9,
    injured2016: 127470,
    injuredShare2016: 25.8,
    accidents2017: 116158,
    accidentShare2017: 25.0,
    killed2017: 39812,
    killedShare2017: 26.9,
    injured2017: 119582,
    injuredShare2017: 25.4,
  },
  {
    roadCategory: 'Other Roads',
    accidents2016: 216638,
    accidentShare2016: 45.1,
    killed2016: 56643,
    killedShare2016: 37.6,
    injured2016: 220868,
    injuredShare2016: 44.6,
    accidents2017: 207286,
    accidentShare2017: 44.6,
    killed2017: 54920,
    killedShare2017: 37.1,
    injured2017: 208771,
    injuredShare2017: 44.3,
  },
  {
    roadCategory: 'Total',
    accidents2016: 480652,
    accidentShare2016: 100.0,
    killed2016: 150785,
    killedShare2016: 100.0,
    injured2016: 494624,
    injuredShare2016: 100.0,
    accidents2017: 464910,
    accidentShare2017: 100.0,
    killed2017: 147913,
    killedShare2017: 100.0,
    injured2017: 470975,
    injuredShare2017: 100.0,
  },
];

// Source: Uploaded GeoJSON & CSV (potholes-india.geojson / media_1796363949989_02b15709.csv, ODbL 1.0)
export const KAMARTOD_FEATURES: KamarTodRawFeature[] = [
  { id: 1, lat: 12.987959, lng: 77.697255, roadType: 'city_road', roadName: 'Doddanekkundi / ORR Corridor', severityNum: 2, status: 'open', upvotes: 8, photoCount: 2, firstReported: '2026-09-27T13:17:49.000Z', lastReported: '2026-09-27T13:18:30.000Z', url: 'https://kamartod.in/pothole.html?id=1' },
  { id: 2, lat: 12.944594, lng: 77.680272, roadType: 'city_road', roadName: 'Bellandur / Outer Ring Road', severityNum: 2, status: 'open', upvotes: 1, photoCount: 1, firstReported: '2026-09-30T12:08:45.000Z', lastReported: '2026-09-30T12:08:45.000Z', url: 'https://kamartod.in/pothole.html?id=2' },
  { id: 3, lat: 12.947471, lng: 77.680687, roadType: 'city_road', roadName: 'Bellandur Junction Approach', severityNum: 3, status: 'open', upvotes: 2, photoCount: 1, firstReported: '2026-09-30T12:10:06.000Z', lastReported: '2026-09-30T12:10:06.000Z', url: 'https://kamartod.in/pothole.html?id=3' },
  { id: 4, lat: 12.947533, lng: 77.680691, roadType: 'city_road', roadName: 'Bellandur Junction Approach (7m from #3)', severityNum: 2, status: 'open', upvotes: 1, photoCount: 1, firstReported: '2026-09-30T12:10:38.000Z', lastReported: '2026-09-30T12:10:38.000Z', url: 'https://kamartod.in/pothole.html?id=4' },
  { id: 5, lat: 12.948725, lng: 77.684794, roadType: 'city_road', roadName: 'Ecospace / Bellandur East', severityNum: 1, status: 'open', upvotes: 1, photoCount: 1, firstReported: '2026-09-30T12:11:01.000Z', lastReported: '2026-09-30T12:11:01.000Z', url: 'https://kamartod.in/pothole.html?id=5' },
  { id: 6, lat: 12.954136, lng: 77.689282, roadType: 'city_road', roadName: 'Devarabisanahalli / ORR', severityNum: 3, status: 'open', upvotes: 1, photoCount: 1, firstReported: '2026-09-30T12:17:46.000Z', lastReported: '2026-09-30T12:17:46.000Z', url: 'https://kamartod.in/pothole.html?id=6' },
  { id: 7, lat: 12.97296, lng: 77.693584, roadType: 'local_street', roadName: 'Marathahalli Inner Street', severityNum: 2, status: 'open', upvotes: 1, photoCount: 1, firstReported: '2026-09-30T12:38:22.000Z', lastReported: '2026-09-30T12:38:22.000Z', url: 'https://kamartod.in/pothole.html?id=7' },
  { id: 8, lat: 12.972989, lng: 77.694038, roadType: 'local_street', roadName: 'Marathahalli Inner Street (49m from #7)', severityNum: 3, status: 'open', upvotes: 1, photoCount: 1, firstReported: '2026-09-30T12:41:34.000Z', lastReported: '2026-09-30T12:41:34.000Z', url: 'https://kamartod.in/pothole.html?id=8' },
  { id: 9, lat: 12.980571, lng: 77.694989, roadType: 'city_road', roadName: 'Karthik Nagar / ORR Stretch', severityNum: 2, status: 'open', upvotes: 1, photoCount: 1, firstReported: '2026-09-30T13:00:27.000Z', lastReported: '2026-09-30T13:00:27.000Z', url: 'https://kamartod.in/pothole.html?id=9' },
];

export const BENGALURU_ZONE: CityZone = {
  id: 7,
  cityName: 'Bengaluru',
  stateName: 'Karnataka',
  zoneCode: 'BLR-ORR',
  name: 'Outer Ring Road East (Bellandur–Marathahalli)',
  centerLat: 12.9620,
  centerLng: 77.6880,
  populationEstimate: 310000,
};

function mapSeverity(sevNum: 1 | 2 | 3) {
  if (sevNum === 3) return 'CRITICAL' as const;
  if (sevNum === 2) return 'HIGH' as const;
  return 'MEDIUM' as const;
}

export const KAMARTOD_ISSUES: CivicIssue[] = KAMARTOD_FEATURES.map((f) => {
  const severity = mapSeverity(f.severityNum);
  const sevScore = severity === 'CRITICAL' ? 30 : severity === 'HIGH' ? 22 : 13;
  const safetyScore = 18; // Pothole public safety risk
  const citizensScore = f.roadType === 'city_road' ? 13.5 : 10.5;
  const durationScore = 8.0;
  const proxScore = f.roadType === 'city_road' ? 8.0 : 4.0;
  const supportScore = Math.min(8, Math.round((f.upvotes / 15) * 80) / 10);
  const totalScore = Math.min(100, Math.round((sevScore + safetyScore + citizensScore + durationScore + proxScore + supportScore) * 10) / 10);
  const priorityLevel = totalScore >= 78 ? 'CRITICAL' : totalScore >= 56 ? 'HIGH' : totalScore >= 34 ? 'MEDIUM' : 'LOW';

  return {
    id: 100 + f.id,
    trackingCode: `KMT-BLR-${String(f.id).padStart(4, '0')}`,
    title: `Pothole #${f.id} on ${f.roadType.replace('_', ' ')} (${f.roadName})`,
    description: `Imported from uploaded KamarTod ODbL GeoJSON dataset. Road type: ${f.roadType}. Raw severity: ${f.severityNum}/3, photos: ${f.photoCount}, community upvotes: ${f.upvotes}. Source: ${f.url}`,
    category: 'POTHOLE',
    aiSuggestedCategory: 'POTHOLE',
    severity,
    priorityLevel,
    priorityScore: totalScore,
    priorityBreakdown: {
      totalScore,
      level: priorityLevel,
      severityScore: sevScore,
      safetyRiskScore: safetyScore,
      citizensAffectedScore: citizensScore,
      durationScore,
      proximityScore: proxScore,
      supportScore,
      nearestSensitiveLandmark: 'Outer Ring Road IT Transit Corridor',
    },
    status: 'REPORTED',
    latitude: f.lat,
    longitude: f.lng,
    addressText: `${f.roadName}, Bengaluru (${f.lat.toFixed(5)}, ${f.lng.toFixed(5)})`,
    zoneId: 7,
    zoneName: BENGALURU_ZONE.name,
    citizensAffectedEstimate: f.roadType === 'city_road' ? 480 : 140,
    supportCount: f.upvotes,
    reopenCount: 0,
    isDemoData: false,
    sourceLabel: 'KamarTod ODbL',
    sourceUrl: f.url,
    reporterDisplayLabel: 'KamarTod Open Data (ODbL 1.0)',
    images: [],
    history: [
      {
        id: 1000 + f.id,
        toStatus: 'REPORTED',
        changedByRole: 'EXTERNAL_ODBL_IMPORT',
        remarks: `Imported from potholes-india.geojson (first reported ${f.firstReported}).`,
        createdAt: f.firstReported,
      },
    ],
    createdAt: f.firstReported,
    updatedAt: f.lastReported,
    resolvedAt: null,
  };
});
