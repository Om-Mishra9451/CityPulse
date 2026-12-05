import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, Layers, LocateFixed, Navigation, ZoomIn, ZoomOut } from 'lucide-react';
import { BlackspotCluster, CATEGORY_LABELS, CivicIssue, HospitalItem } from '../types/citypulse';
import { PredictedHazardMarker } from '../types/weatherSafety';
import { OverpassRoadWay } from '../types/civicIntelligence';
import { PriorityBadge, StatusBadge } from './Badges';

export type MapCityViewport = 'LUCKNOW';

interface CityMapCanvasProps {
  issues: CivicIssue[];
  selectedIssueId?: number | null;
  onSelectIssue?: (issue: CivicIssue) => void;
  hospitals?: HospitalItem[];
  blackspots?: BlackspotCluster[];
  predictedMarkers?: PredictedHazardMarker[];
  selectedPredictedMarkerId?: string | null;
  onSelectPredictedMarker?: (marker: PredictedHazardMarker | null) => void;
  weatherOverlayActive?: boolean;
  overpassRoads?: OverpassRoadWay[];
  showRoadOverlay?: boolean;
  showDensityZones?: boolean;
  pickerMode?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (coords: { lat: number; lng: number }) => void;
  heightClass?: string;
  viewport?: MapCityViewport;
}

const LUCKNOW_CONFIG = {
  label: 'Lucknow Road Safety GIS (Uttar Pradesh)',
  center: { lat: 26.854, lng: 80.955 },
  bounds: { minLat: 26.740, maxLat: 26.945, minLng: 80.870, maxLng: 81.075 },
  landmarks: [
    { name: 'KGMU Trauma', type: 'H', lat: 26.8692, lng: 80.9162 },
    { name: 'RMLIMS', type: 'H', lat: 26.8632, lng: 81.0040 },
    { name: 'SGPGI', type: 'H', lat: 26.7453, lng: 80.9355 },
    { name: 'Charbagh Metro', type: 'M', lat: 26.8318, lng: 80.9191 },
    { name: 'Hazratganj Metro', type: 'M', lat: 26.8486, lng: 80.9422 },
    { name: 'Awadh Crossing', type: 'T', lat: 26.8034, lng: 80.8898 },
    { name: 'Chinhat Tiraha', type: 'T', lat: 26.8810, lng: 81.0550 },
  ],
  zones: [
    { name: 'Hazratganj', lat: 26.8489, lng: 80.9425 },
    { name: 'Gomti Nagar', lat: 26.8548, lng: 81.0012 },
    { name: 'Alambagh', lat: 26.8130, lng: 80.8965 },
    { name: 'Indira Nagar', lat: 26.8825, lng: 80.9960 },
    { name: 'Charbagh', lat: 26.8322, lng: 80.9195 },
    { name: 'Aliganj', lat: 26.8972, lng: 80.9415 },
    { name: 'Chinhat', lat: 26.8810, lng: 81.0550 },
    { name: 'Jankipuram', lat: 26.9235, lng: 80.9520 },
    { name: 'Aminabad', lat: 26.8442, lng: 80.9255 },
    { name: 'Mahanagar', lat: 26.8768, lng: 80.9570 },
  ],
};

export function isWithinLucknowBounds(lat: number, lng: number): boolean {
  return lat >= 26.65 && lat <= 27.05 && lng >= 80.75 && lng <= 81.15;
}

export const CityMapCanvas: React.FC<CityMapCanvasProps> = ({
  issues,
  selectedIssueId,
  onSelectIssue,
  hospitals = [],
  blackspots = [],
  predictedMarkers = [],
  selectedPredictedMarkerId = null,
  onSelectPredictedMarker,
  weatherOverlayActive = false,
  overpassRoads = [],
  showRoadOverlay = false,
  showDensityZones = true,
  pickerMode = false,
  pickedCoords,
  onPickCoords,
  heightClass = 'h-[480px]',
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const googleDivRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [showHeatmap, setShowHeatmap] = useState(showDensityZones);
  const [googleMapReady, setGoogleMapReady] = useState(false);
  const [internalSelectedPredId, setInternalSelectedPredId] = useState<string | null>(null);

  const activePredId = selectedPredictedMarkerId ?? internalSelectedPredId;
  const selectedPredictedMarker = useMemo(
    () => predictedMarkers.find((m) => m.id === activePredId) || null,
    [predictedMarkers, activePredId]
  );

  const selectedIssue = useMemo(
    () => (selectedPredictedMarker ? null : issues.find((i) => i.id === selectedIssueId) || null),
    [issues, selectedIssueId, selectedPredictedMarker]
  );

  const isWeatherMode = weatherOverlayActive || predictedMarkers.length > 0;

  // Filter strictly to Lucknow geographical boundaries
  const lucknowIssues = useMemo(
    () => issues.filter((i) => isWithinLucknowBounds(i.latitude, i.longitude)),
    [issues]
  );

  const project = (lat: number, lng: number) => {
    const b = LUCKNOW_CONFIG.bounds;
    const x = ((lng - b.minLng) / (b.maxLng - b.minLng)) * 1000;
    const y = (1 - (lat - b.minLat) / (b.maxLat - b.minLat)) * 680;
    return { x: Math.max(24, Math.min(976, x)), y: Math.max(24, Math.min(656, y)) };
  };

  const unproject = (x: number, y: number) => {
    const b = LUCKNOW_CONFIG.bounds;
    const lng = b.minLng + (x / 1000) * (b.maxLng - b.minLng);
    const lat = b.minLat + (1 - y / 680) * (b.maxLat - b.minLat);
    return { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) };
  };

  const isOverdueIssue = (issue: CivicIssue) =>
    Boolean(
      issue.slaDeadlineAt &&
        issue.status !== 'RESOLVED' &&
        issue.status !== 'REJECTED' &&
        new Date(issue.slaDeadlineAt).getTime() < Date.now()
    );

  const pinColor = (issue: CivicIssue) => {
    if (issue.status === 'RESOLVED') return '#16A34A'; // Green: resolved
    if (isOverdueIssue(issue)) return '#9333EA'; // Purple: overdue past SLA
    if (issue.verificationStatus === 'Potential duplicate') return '#D97706'; // Amber: duplicate cluster
    if (issue.verificationStatus === 'Suspicious') return '#B45309'; // Dark Amber: suspicious human review
    if (issue.verificationStatus === 'Pending verification') return '#EAB308'; // Yellow: pending verification
    if (isWeatherMode) return '#2563EB'; // Blue: citizen-reported incident / verified in weather hazard mode
    if (issue.category === 'ROAD_ACCIDENT') return '#DC2626'; // Red: accidents
    if (issue.category === 'ROAD_CONSTRUCTION' || issue.status === 'IN_PROGRESS' || issue.status === 'ASSIGNED') {
      return '#2563EB'; // Blue: construction / active repair
    }
    return '#F97316'; // Orange: potholes, open manholes, fallen trees, waterlogging, etc.
  };

  const predictedColor = (risk: PredictedHazardMarker['riskLevel']) => {
    if (risk === 'HIGH') return '#DC2626'; // Red
    if (risk === 'MODERATE') return '#F97316'; // Orange
    return '#EAB308'; // Yellow
  };

  const gmapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  useEffect(() => {
    if (!gmapsKey || !googleDivRef.current) return;
    const win = window as unknown as { google?: any };
    if (win.google?.maps) {
      initGoogleMap(win.google);
      return;
    }
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${gmapsKey}`;
    script.async = true;
    script.onload = () => {
      if ((window as unknown as { google?: any }).google?.maps) {
        initGoogleMap((window as unknown as { google?: any }).google);
      }
    };
    document.head.appendChild(script);
  }, [gmapsKey, lucknowIssues, pickerMode, pickedCoords, hospitals]);

  const initGoogleMap = (google: any) => {
    if (!googleDivRef.current) return;
    const map = new google.maps.Map(googleDivRef.current, {
      center: LUCKNOW_CONFIG.center,
      zoom: 12,
      mapTypeControl: false,
      streetViewControl: false,
    });
    lucknowIssues.forEach((issue) => {
      const marker = new google.maps.Marker({
        position: { lat: issue.latitude, lng: issue.longitude },
        map,
        title: `${issue.trackingCode}: ${issue.title}`,
      });
      marker.addListener('click', () => onSelectIssue?.(issue));
    });
    if (pickerMode && onPickCoords) {
      map.addListener('click', (e: any) => {
        onPickCoords({ lat: e.latLng.lat(), lng: e.latLng.lng() });
      });
    }
    setGoogleMapReady(true);
  };

  const zoneCounts = useMemo(() => {
    const map = new Map<string, number>();
    LUCKNOW_CONFIG.zones.forEach((z) => {
      const count = lucknowIssues.filter(
        (i) => i.status !== 'RESOLVED' && Math.hypot(i.latitude - z.lat, i.longitude - z.lng) < 0.025
      ).length;
      map.set(z.name, count);
    });
    return map;
  }, [lucknowIssues]);

  const clusters = useMemo(() => {
    const threshold = zoom >= 1.5 ? 0 : 32 / zoom;
    const items: Array<{ x: number; y: number; issues: CivicIssue[] }> = [];
    for (const issue of lucknowIssues) {
      const pt = project(issue.latitude, issue.longitude);
      if (threshold === 0) {
        items.push({ x: pt.x, y: pt.y, issues: [issue] });
        continue;
      }
      const existing = items.find((c) => Math.hypot(c.x - pt.x, c.y - pt.y) < threshold);
      if (existing) {
        existing.issues.push(issue);
      } else {
        items.push({ x: pt.x, y: pt.y, issues: [issue] });
      }
    }
    return items;
  }, [lucknowIssues, zoom]);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!pickerMode || !onPickCoords || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1000;
    const y = ((e.clientY - rect.top) / rect.height) * 680;
    onPickCoords(unproject(x, y));
  };

  if (gmapsKey && googleMapReady) {
    return (
      <div className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200 bg-slate-100`}>
        <div ref={googleDivRef} className="w-full h-full" />
      </div>
    );
  }

  return (
    <div className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 select-none`}>
      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2">
        <span className="px-3 py-1 rounded-full bg-white/95 backdrop-blur border border-slate-200 text-xs font-semibold text-slate-800 shadow-sm flex items-center gap-1.5">
          <LocateFixed className="w-3.5 h-3.5 text-blue-600" />
          {LUCKNOW_CONFIG.label} ({lucknowIssues.length} pins)
          {pickerMode ? ' · Click anywhere to drop pin' : ''}
        </span>
        {!pickerMode && (
          <button
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            className={`px-2.5 py-1 rounded-full text-xs font-semibold border shadow-sm flex items-center gap-1 transition-colors ${
              showHeatmap ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Risk Heatmap
          </button>
        )}
      </div>

      <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(2.0, Number((z + 0.25).toFixed(2))))}
          className="p-2 rounded-xl bg-white/95 border border-slate-200 shadow-sm hover:bg-slate-50 text-slate-700"
          title="Zoom in"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
          className="p-2 rounded-xl bg-white/95 border border-slate-200 shadow-sm hover:bg-slate-50 text-slate-700"
          title="Zoom out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
      </div>

      <div className="w-full h-full overflow-auto">
        <svg
          ref={svgRef}
          viewBox="0 0 1000 680"
          onClick={handleSvgClick}
          style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
          className={`w-full h-full transition-transform duration-200 ${pickerMode ? 'cursor-crosshair' : 'cursor-default'}`}
        >
          <rect width="1000" height="680" fill="#F8FAFC" />

          {/* Gomti Riverfront */}
          <path
            d="M 120 140 Q 300 200 410 290 T 720 340 Q 860 370 960 460"
            fill="none"
            stroke="#BFDBFE"
            strokeWidth="22"
            strokeLinecap="round"
            opacity="0.75"
          />
          <text x="510" y="292" fill="#1D4ED8" fontSize="11" fontWeight="700">
            Gomti Riverfront
          </text>

          {/* Major Lucknow Road Network */}
          <g stroke="#CBD5E1" strokeWidth="6" fill="none" strokeLinecap="round">
            <path d="M 160 570 Q 490 540 760 390 Q 840 310 820 190" stroke="#94A3B8" strokeWidth="9" />
            <path d="M 60 510 L 260 380 L 400 310 L 720 190 L 940 160" stroke="#94A3B8" strokeWidth="8" />
            <path d="M 355 340 L 405 40" stroke="#CBD5E1" strokeWidth="6" />
            <path d="M 300 395 L 350 645" stroke="#CBD5E1" strokeWidth="6" />
          </g>
          <g fill="#64748B" fontSize="11" fontWeight="600">
            <text x="560" y="472" transform="rotate(-24 560 472)">Shaheed Path Expressway</text>
            <text x="530" y="242" transform="rotate(-18 530 242)">Faizabad / Ayodhya Road (NH-27)</text>
            <text x="130" y="452" transform="rotate(-32 130 452)">Kanpur Road</text>
            <text x="392" y="135" transform="rotate(-82 392 135)">Sitapur / Kursi Rd</text>
            <text x="338" y="560" transform="rotate(78 338 560)">Raebareli Rd</text>
          </g>

          {[140, 280, 420, 560].map((y) => (
            <line key={y} x1="0" y1={y} x2="1000" y2={y} stroke="#E2E8F0" strokeDasharray="4 6" />
          ))}
          {[200, 400, 600, 800].map((x) => (
            <line key={x} x1={x} y1="0" x2={x} y2="680" stroke="#E2E8F0" strokeDasharray="4 6" />
          ))}

          {/* OSM Overpass Road Network Overlay */}
          {showRoadOverlay &&
            overpassRoads.slice(0, 80).map((road) => {
              const pt = project(road.centerLat, road.centerLon);
              return (
                <g key={`osm-${road.osmId}`}>
                  <circle cx={pt.x} cy={pt.y} r="3.5" fill="#0F766E" opacity="0.6" />
                </g>
              );
            })}

          {/* Locality Heatmap / Zone Labels */}
          {showHeatmap &&
            LUCKNOW_CONFIG.zones.map((z) => {
              const { x, y } = project(z.lat, z.lng);
              const count = zoneCounts.get(z.name) || 0;
              const radius = 28 + count * 12;
              return (
                <g key={z.name}>
                  {count > 0 && (
                    <circle
                      cx={x}
                      cy={y}
                      r={radius}
                      fill={count >= 2 ? '#DC2626' : '#F97316'}
                      opacity={count >= 2 ? 0.14 : 0.09}
                    />
                  )}
                  <text x={x} y={y + 34} textAnchor="middle" fill="#334155" fontSize="10.5" fontWeight="700">
                    {z.name}
                  </text>
                </g>
              );
            })}

          {/* Blackspot Rings */}
          {showHeatmap &&
            blackspots.map((b) => {
              const { x, y } = project(b.latitude, b.longitude);
              const color = b.riskLevel === 'CRITICAL' ? '#DC2626' : '#F97316';
              return (
                <g key={b.clusterId}>
                  <circle cx={x} cy={y} r={34} fill={color} opacity="0.16" />
                  <circle cx={x} cy={y} r={22} fill="none" stroke={color} strokeWidth="2" strokeDasharray="4 3" />
                </g>
              );
            })}

          {/* Hospitals Overlay */}
          {hospitals.map((h) => {
            const { x, y } = project(h.latitude, h.longitude);
            return (
              <g key={`hosp-${h.id}`}>
                <rect x={x - 9} y={y - 9} width="18" height="18" rx="5" fill="#059669" stroke="#FFFFFF" strokeWidth="1.5" />
                <text x={x} y={y + 3.5} textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="800">
                  H
                </text>
              </g>
            );
          })}

          {/* Key Lucknow Landmarks */}
          {hospitals.length === 0 &&
            LUCKNOW_CONFIG.landmarks.map((lm) => {
              const { x, y } = project(lm.lat, lm.lng);
              return (
                <g key={lm.name}>
                  <rect x={x - 8} y={y - 8} width="16" height="16" rx="4" fill="#0F172A" opacity="0.82" />
                  <text x={x} y={y + 3.5} textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="700">
                    {lm.type}
                  </text>
                </g>
              );
            })}

          {/* Clustered Issue & Hazard Pins */}
          {clusters.map((cluster, idx) => {
            if (cluster.issues.length > 1) {
              const lead = cluster.issues[0];
              const hasAccident = cluster.issues.some((i) => i.category === 'ROAD_ACCIDENT' && i.status !== 'RESOLVED');
              const bg = isWeatherMode ? '#2563EB' : hasAccident ? '#DC2626' : '#2563EB';
              return (
                <g
                  key={`cluster-${idx}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setZoom((z) => Math.min(2.0, Number((z + 0.5).toFixed(2))));
                    setInternalSelectedPredId(null);
                    onSelectPredictedMarker?.(null);
                    onSelectIssue?.(lead);
                  }}
                  className="cursor-pointer"
                >
                  <circle cx={cluster.x} cy={cluster.y} r="18" fill={bg} opacity="0.2" />
                  <circle cx={cluster.x} cy={cluster.y} r="13" fill={bg} stroke="#FFFFFF" strokeWidth="2.5" />
                  <text x={cluster.x} y={cluster.y + 4} textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="800">
                    {cluster.issues.length}
                  </text>
                </g>
              );
            }

            const issue = cluster.issues[0];
            const isSelected = !selectedPredictedMarker && issue.id === selectedIssueId;
            const color = pinColor(issue);
            return (
              <g
                key={issue.id}
                onClick={(e) => {
                  e.stopPropagation();
                  setInternalSelectedPredId(null);
                  onSelectPredictedMarker?.(null);
                  onSelectIssue?.(issue);
                }}
                className="cursor-pointer"
              >
                {isSelected && <circle cx={cluster.x} cy={cluster.y} r="18" fill={color} opacity="0.24" />}
                <circle
                  cx={cluster.x}
                  cy={cluster.y}
                  r={isSelected ? 11 : 8.5}
                  fill={color}
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                />
                {!isWeatherMode && issue.category === 'ROAD_ACCIDENT' && issue.status !== 'RESOLVED' && (
                  <circle cx={cluster.x} cy={cluster.y} r="14" fill="none" stroke={color} strokeWidth="1.5" opacity="0.65" />
                )}
              </g>
            );
          })}

          {/* Forecast-Area Weather Hazard Prediction Markers (Diamond Markers) */}
          {!pickerMode &&
            predictedMarkers.map((pm) => {
              const pt = project(pm.latitude, pm.longitude);
              const color = predictedColor(pm.riskLevel);
              const isSelected = selectedPredictedMarker?.id === pm.id;
              const size = isSelected ? 11 : 9;
              return (
                <g
                  key={pm.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setInternalSelectedPredId(pm.id);
                    onSelectPredictedMarker?.(pm);
                  }}
                  className="cursor-pointer"
                >
                  <circle cx={pt.x} cy={pt.y} r={isSelected ? 22 : 17} fill={color} opacity={isSelected ? 0.28 : 0.16} />
                  <circle cx={pt.x} cy={pt.y} r={14} fill="none" stroke={color} strokeWidth="1.5" strokeDasharray="3 3" />
                  <polygon
                    points={`${pt.x},${pt.y - size} ${pt.x + size},${pt.y} ${pt.x},${pt.y + size} ${pt.x - size},${pt.y}`}
                    fill={color}
                    stroke="#0F172A"
                    strokeWidth="1.8"
                  />
                </g>
              );
            })}

          {pickerMode && pickedCoords && (
            <g>
              {(() => {
                const { x, y } = project(pickedCoords.lat, pickedCoords.lng);
                return (
                  <>
                    <circle cx={x} cy={y} r="18" fill="#2563EB" opacity="0.22" />
                    <circle cx={x} cy={y} r="9" fill="#2563EB" stroke="#FFFFFF" strokeWidth="3" />
                  </>
                );
              })()}
            </g>
          )}
        </svg>
      </div>

      <div className="absolute bottom-3 left-3 z-10 bg-white/95 backdrop-blur border border-slate-200 rounded-xl px-3 py-1.5 flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-700 shadow-sm">
        {isWeatherMode ? (
          <>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> Verified / Citizen</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-yellow-500" /> Pending</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-600" /> Duplicate</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-purple-600" /> Overdue SLA</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rotate-45 bg-red-600 border border-slate-900/40" /> Env Risk Zone</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Resolved</span>
          </>
        ) : (
          <>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-600" /> Accidents</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-purple-600" /> Overdue</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-600" /> Duplicate</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-orange-500" /> Hazards</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Resolved</span>
          </>
        )}
        {hospitals.length > 0 ? (
          <span className="flex items-center gap-1 text-emerald-700 font-semibold">H Hospitals</span>
        ) : (
          <span className="flex items-center gap-1 text-slate-500"><Crosshair className="w-3 h-3" /> Landmarks</span>
        )}
      </div>

      {selectedPredictedMarker && !pickerMode && (
        <div className="hidden sm:block absolute bottom-3 right-3 z-10 w-80 bg-white rounded-2xl border border-slate-200 shadow-lg p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              {selectedPredictedMarker.hazardType}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                selectedPredictedMarker.riskLevel === 'HIGH'
                  ? 'bg-red-50 text-red-700 border-red-200'
                  : selectedPredictedMarker.riskLevel === 'MODERATE'
                  ? 'bg-orange-50 text-orange-700 border-orange-200'
                  : 'bg-yellow-50 text-yellow-800 border-yellow-300'
              }`}
            >
              {selectedPredictedMarker.riskLevel} RISK
            </span>
          </div>
          <div className="text-sm font-bold text-slate-900">{selectedPredictedMarker.areaName}</div>
          <div className="text-[11px] text-slate-600 bg-slate-50 rounded-lg p-2 border border-slate-100">
            <span className="font-semibold text-slate-800">Weather Data:</span> {selectedPredictedMarker.weatherDataSummary}
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[10px] text-slate-600 pt-1 border-t border-slate-100">
            <div>
              <span className="text-slate-400 block">Source</span>
              <span className="font-semibold text-slate-800">{selectedPredictedMarker.source}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Verification</span>
              <span className="font-semibold text-amber-700">{selectedPredictedMarker.verificationStatus}</span>
            </div>
          </div>
          <div className="text-[10px] text-slate-400">
            Predicted: {selectedPredictedMarker.predictionTimestampIst}
          </div>
        </div>
      )}

      {selectedIssue && !selectedPredictedMarker && !pickerMode && (
        <div className="hidden sm:block absolute bottom-3 right-3 z-10 w-72 bg-white rounded-2xl border border-slate-200 shadow-lg p-3.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono font-semibold text-blue-700">{selectedIssue.trackingCode}</span>
            <PriorityBadge level={selectedIssue.priorityLevel} score={selectedIssue.priorityScore} />
          </div>
          <div className="text-sm font-bold text-slate-900 line-clamp-1">{selectedIssue.title}</div>
          <div className="text-xs text-slate-500 line-clamp-1">{selectedIssue.addressText || selectedIssue.zoneName}</div>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-600 pt-1">
            <span className="px-1.5 py-0.5 rounded bg-slate-100 font-semibold">
              Source: {selectedIssue.isDemoData ? 'Demo Data' : 'Citizen Report'}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-slate-100 font-semibold">
              {selectedIssue.status === 'RESOLVED' ? 'Resolved' : selectedIssue.status === 'VERIFIED' ? 'Verified' : 'Citizen Reported'}
            </span>
          </div>
          <div className="pt-1 flex items-center justify-between">
            <StatusBadge status={selectedIssue.status} />
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${selectedIssue.latitude},${selectedIssue.longitude}`}
              target="_blank"
              rel="noreferrer"
              className="text-[11px] font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
            >
              <Navigation className="w-3 h-3" />
              Navigate
            </a>
          </div>
          <div className="text-[10px] text-slate-400">
            {CATEGORY_LABELS[selectedIssue.category]} · {new Date(selectedIssue.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
          </div>
        </div>
      )}
    </div>
  );
};
