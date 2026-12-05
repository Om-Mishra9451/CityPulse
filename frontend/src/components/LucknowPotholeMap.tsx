import React, { useEffect } from 'react';
import { CircleMarker, MapContainer, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { PotholeRecord, PotholeSeverity } from '../types/citypulse';

export const LUCKNOW_CENTER: [number, number] = [26.854, 80.952];

const SEVERITY_COLORS: Record<PotholeSeverity, string> = {
  Critical: '#991b1b',
  High: '#dc2626',
  Medium: '#ea580c',
  Low: '#16a34a',
};

interface MapViewportControllerProps {
  focusCoords: [number, number] | null;
  pickMode?: boolean;
  onPickLocation?: (lat: number, lng: number) => void;
}

const MapInteractionController: React.FC<MapViewportControllerProps> = ({
  focusCoords,
  pickMode,
  onPickLocation,
}) => {
  const map = useMap();

  useEffect(() => {
    if (focusCoords) {
      map.flyTo(focusCoords, Math.max(map.getZoom(), 14), { duration: 0.6 });
    }
  }, [focusCoords, map]);

  useMapEvents({
    click(event) {
      if (pickMode && onPickLocation) {
        onPickLocation(
          Number(event.latlng.lat.toFixed(6)),
          Number(event.latlng.lng.toFixed(6))
        );
      }
    },
  });

  return null;
};

interface LucknowPotholeMapProps {
  potholes: PotholeRecord[];
  selectedPothole: PotholeRecord | null;
  onSelectPothole: (pothole: PotholeRecord) => void;
  pickMode?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickLocation?: (lat: number, lng: number) => void;
}

export const LucknowPotholeMap: React.FC<LucknowPotholeMapProps> = ({
  potholes,
  selectedPothole,
  onSelectPothole,
  pickMode = false,
  pickedCoords,
  onPickLocation,
}) => {
  const focusCoords: [number, number] | null = selectedPothole
    ? [selectedPothole.latitude, selectedPothole.longitude]
    : null;

  return (
    <div className="relative h-[430px] sm:h-[520px] lg:h-[580px] w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
      <MapContainer
        center={LUCKNOW_CENTER}
        zoom={12}
        scrollWheelZoom={true}
        className="h-full w-full z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapInteractionController
          focusCoords={focusCoords}
          pickMode={pickMode}
          onPickLocation={onPickLocation}
        />

        {potholes.map((pothole) => {
          const isResolved = pothole.status === 'Resolved';
          const isRejected = pothole.status === 'Rejected';
          const isVerified = pothole.status === 'Verified' || pothole.status === 'In Progress';
          const isSelected = selectedPothole?.id === pothole.id;
          const color = isRejected ? '#64748b' : SEVERITY_COLORS[pothole.severity] || '#ea580c';
          const radius =
            pothole.severity === 'Critical'
              ? 12
              : pothole.severity === 'High'
              ? 10
              : pothole.severity === 'Medium'
              ? 8.5
              : 7;

          return (
            <React.Fragment key={pothole.id}>
              {isSelected && (
                <CircleMarker
                  center={[pothole.latitude, pothole.longitude]}
                  radius={radius + 7}
                  pathOptions={{
                    color: '#1d4ed8',
                    weight: 2,
                    fillColor: '#3b82f6',
                    fillOpacity: 0.14,
                    dashArray: '4 4',
                  }}
                />
              )}

              <CircleMarker
                center={[pothole.latitude, pothole.longitude]}
                radius={isResolved || isRejected ? Math.max(radius - 1, 6) : radius}
                pathOptions={
                  isResolved
                    ? {
                        color: '#059669',
                        weight: 3,
                        dashArray: '4 3',
                        fillColor: '#ecfdf5',
                        fillOpacity: 0.7,
                      }
                    : isRejected
                    ? {
                        color: '#64748b',
                        weight: 2,
                        dashArray: '2 4',
                        fillColor: '#f1f5f9',
                        fillOpacity: 0.6,
                      }
                    : isVerified
                    ? {
                        color: '#1d4ed8',
                        weight: 2.8,
                        fillColor: color,
                        fillOpacity: 0.92,
                      }
                    : {
                        color: '#ffffff',
                        weight: 2.5,
                        fillColor: color,
                        fillOpacity: 0.85,
                      }
                }
                eventHandlers={{
                  click: () => onSelectPothole(pothole),
                }}
              >
                <Popup minWidth={240} maxWidth={310}>
                  <div className="space-y-1.5 text-slate-800 text-xs">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-mono font-bold text-slate-600">
                        {pothole.complaintCode || `#${pothole.id}`}
                      </span>
                      <div className="flex items-center gap-1">
                        {pothole.isDemo ? (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold text-[10px]">
                            DEMO DATA
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold text-[10px]">
                            CITIZEN REPORT
                          </span>
                        )}
                        <span
                          className={`px-1.5 py-0.5 rounded font-semibold text-[10px] ${
                            pothole.status === 'Pending'
                              ? 'bg-amber-50 text-amber-700'
                              : pothole.status === 'Rejected'
                              ? 'bg-slate-200 text-slate-700'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {pothole.status === 'Pending'
                            ? 'Unverified'
                            : pothole.status === 'Rejected'
                            ? 'Rejected'
                            : 'Verified'}
                        </span>
                      </div>
                    </div>

                    <p className="font-bold text-sm text-navy-900 leading-snug">
                      {pothole.roadName}
                    </p>
                    <p className="text-slate-600 font-medium">
                      Locality: {pothole.locality}, {pothole.district}
                    </p>

                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      <span
                        className="px-2 py-0.5 rounded font-semibold text-[10px] text-white"
                        style={{ backgroundColor: color }}
                      >
                        {pothole.severity}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-semibold text-[10px] ${
                          isResolved
                            ? 'bg-emerald-100 text-emerald-800'
                            : isRejected
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        {pothole.status}
                      </span>
                    </div>

                    {pothole.description && (
                      <p className="text-slate-600 leading-relaxed pt-1">
                        {pothole.description}
                      </p>
                    )}

                    <p className="text-[11px] font-mono text-slate-500">
                      GPS: {pothole.latitude.toFixed(5)}, {pothole.longitude.toFixed(5)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Reported: {new Date(pothole.reportedAt).toLocaleString('en-IN')}
                    </p>

                    {pothole.imageUrl && (
                      <img
                        src={pothole.imageUrl}
                        alt={pothole.title}
                        className="w-full h-24 object-cover rounded-lg border border-slate-200 mt-1"
                      />
                    )}
                  </div>
                </Popup>
              </CircleMarker>
            </React.Fragment>
          );
        })}

        {pickedCoords && (
          <CircleMarker
            center={[pickedCoords.lat, pickedCoords.lng]}
            radius={9}
            pathOptions={{
              color: '#1d4ed8',
              weight: 3,
              fillColor: '#2563eb',
              fillOpacity: 0.7,
            }}
          />
        )}
      </MapContainer>

      {pickMode && (
        <div className="pointer-events-none absolute top-3 left-14 right-3 z-[400] flex justify-center">
          <div className="bg-blue-700 text-white text-xs font-semibold px-3 py-1.5 rounded-full shadow-lg">
            Click anywhere inside Lucknow on the map to set the pothole GPS pin
          </div>
        </div>
      )}
    </div>
  );
};
