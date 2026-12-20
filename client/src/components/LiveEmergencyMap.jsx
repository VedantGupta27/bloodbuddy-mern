import React, { useMemo, useState } from 'react';
import {
  AdvancedMarker,
  Circle,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiIsLoaded,
} from '@vis.gl/react-google-maps';
import { MapPin, Navigation, ShieldCheck } from 'lucide-react';

function HospitalPinMarker({ request, isSelected, onSelect }) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);
  const pos = {
    lat: request.hospitalLocation.coordinates[1],
    lng: request.hospitalLocation.coordinates[0],
  };
  const isCompleted = request.status === 'COMPLETED';
  const isMatched = request.status === 'DONOR_ACCEPTED';
  const bg = isCompleted ? '#059669' : isMatched ? '#D97706' : '#DC2626';
  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={pos}
        title={`${request.requiredBloodGroup} · ${request.hospitalName}`}
        onClick={() => {
          setOpen(true);
          onSelect(request);
        }}
      >
        <Pin
          background={bg}
          borderColor="#FFFFFF"
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.25 : 1.05}
        >
          <span className="text-[11px] font-bold text-white">{request.requiredBloodGroup}</span>
        </Pin>
      </AdvancedMarker>

      {open && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={() => setOpen(false)}>
          <div className="p-1 text-slate-900">
            <div className="text-xs font-semibold text-red-700">
              {request.requiredBloodGroup} Needed · {request.unitsNeeded} Unit(s)
            </div>
            <div className="mt-1 text-sm font-bold leading-snug">{request.hospitalName}</div>
            <div className="mt-1 text-xs text-slate-600">
              Radius: {request.searchRadiusKm} km · {request.notifiedDonors.length} notified
            </div>
            <div className="mt-2">
              <button
                type="button"
                onClick={() => {
                  onSelect(request);
                  setOpen(false);
                }}
                className="w-full rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
              >
                Open Request Details
              </button>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function RadarFallback({ selectedRequest, defaultCenter, currentUser }) {
  return (
    <div className="relative flex h-[380px] w-full flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Geospatial Proximity Radar</h3>
          <p className="text-xs text-slate-500">
            {selectedRequest
              ? `${selectedRequest.hospitalName} · ${selectedRequest.searchRadiusKm} km active ring`
              : 'Showing seeded emergency coordinates'}
          </p>
        </div>
        <span className="font-mono text-xs text-slate-600 tabular-nums">
          {defaultCenter.lat.toFixed(4)}, {defaultCenter.lng.toFixed(4)}
        </span>
      </div>

      <div className="relative mx-auto flex h-60 w-60 items-center justify-center">
        <div className="absolute inset-0 rounded-full border border-dashed border-red-200 bg-red-50/20" />
        <div className="absolute inset-7 rounded-full border border-dashed border-red-300 bg-red-50/30" />
        <div className="absolute inset-14 rounded-full border border-red-400/70 bg-red-50/50" />
        <div className="z-10 flex h-12 w-12 flex-col items-center justify-center rounded-full bg-red-600 text-white shadow-sm">
          <MapPin className="h-4 w-4" />
          <span className="text-[10px] font-bold">
            {selectedRequest?.requiredBloodGroup || 'O+'}
          </span>
        </div>
        {currentUser && (
          <div
            className="absolute right-5 top-8 flex items-center gap-1 rounded-md border border-emerald-600/30 bg-white px-2 py-1 text-[11px] font-medium text-emerald-700 shadow-sm"
            title="Your masked GPS coordinates"
          >
            <Navigation className="h-3 w-3" />
            <span>You ({currentUser.bloodGroup})</span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs text-slate-600">
        <span>Rings: 2 km (Exact) · 5 km (Expanded) · 10 km (Compatible)</span>
        <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
          <ShieldCheck className="h-3.5 w-3.5" />
          Coordinates Masked
        </span>
      </div>
    </div>
  );
}

function LiveGoogleMapCanvas({
  requests,
  selectedRequest,
  defaultCenter,
  onSelectRequest,
  currentUser,
}) {
  const apiIsLoaded = useApiIsLoaded();
  if (!apiIsLoaded) {
    return (
      <RadarFallback
        selectedRequest={selectedRequest}
        defaultCenter={defaultCenter}
        currentUser={currentUser}
      />
    );
  }
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="h-[400px] w-full">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={defaultCenter}
          center={defaultCenter}
          defaultZoom={13}
          gestureHandling="greedy"
          disableDefaultUI={false}
          style={{ width: '100%', height: '100%' }}
        >
          {requests.map((req) => (
            <HospitalPinMarker
              key={req.id}
              request={req}
              isSelected={selectedRequest?.id === req.id}
              onSelect={onSelectRequest}
            />
          ))}

          {selectedRequest && selectedRequest.status === 'ACTIVE' && (
            <Circle
              center={{
                lat: selectedRequest.hospitalLocation.coordinates[1],
                lng: selectedRequest.hospitalLocation.coordinates[0],
              }}
              radius={selectedRequest.searchRadiusKm * 1000}
              strokeColor="#DC2626"
              strokeOpacity={0.75}
              strokeWeight={1.5}
              fillColor="#DC2626"
              fillOpacity={0.08}
            />
          )}

          {currentUser && (
            <AdvancedMarker
              position={{
                lat: currentUser.location.coordinates[1],
                lng: currentUser.location.coordinates[0],
              }}
              title={`Your Position (${currentUser.maskedName})`}
            >
              <Pin background="#059669" borderColor="#FFFFFF" glyphColor="#FFFFFF" scale={0.95}>
                <span className="text-[10px] font-bold text-white">YOU</span>
              </Pin>
            </AdvancedMarker>
          )}
        </GoogleMap>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
        <span>
          Red Pins: Active Hospital Emergencies · Green Pin: Your Location · Circle:{' '}
          <strong className="font-semibold text-slate-900 tabular-nums">
            {selectedRequest ? `${selectedRequest.searchRadiusKm} km` : '2 km'}
          </strong>{' '}
          Broadcast Radius
        </span>
        <span className="text-slate-500">Map data governed by Google Maps End User Terms</span>
      </div>
    </div>
  );
}

/**
 * Component: LiveEmergencyMap
 * Purpose: Safely delegates to LiveGoogleMapCanvas only when Google Maps APIProvider
 *          is mounted, otherwise renders the built-in SVG Geospatial Radar.
 */
export function LiveEmergencyMap({
  requests,
  selectedRequestId,
  onSelectRequest,
  currentUser,
  mapsEnabled,
}) {
  const activeMapRequests = useMemo(
    () => requests.filter((r) => r.status !== 'CANCELLED'),
    [requests],
  );
  const selectedRequest = useMemo(
    () => activeMapRequests.find((r) => r.id === selectedRequestId) || activeMapRequests[0] || null,
    [activeMapRequests, selectedRequestId],
  );
  const defaultCenter = useMemo(() => {
    if (selectedRequest) {
      return {
        lat: selectedRequest.hospitalLocation.coordinates[1],
        lng: selectedRequest.hospitalLocation.coordinates[0],
      };
    }
    if (currentUser) {
      return {
        lat: currentUser.location.coordinates[1],
        lng: currentUser.location.coordinates[0],
      };
    }
    return { lat: 23.1687, lng: 79.9334 };
  }, [selectedRequest, currentUser]);
  if (!mapsEnabled) {
    return (
      <RadarFallback
        selectedRequest={selectedRequest}
        defaultCenter={defaultCenter}
        currentUser={currentUser}
      />
    );
  }
  return (
    <LiveGoogleMapCanvas
      requests={activeMapRequests}
      selectedRequest={selectedRequest}
      defaultCenter={defaultCenter}
      onSelectRequest={onSelectRequest}
      currentUser={currentUser}
    />
  );
}
