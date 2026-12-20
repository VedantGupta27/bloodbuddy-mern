import React, { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useApiIsLoaded,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Clock, Navigation, Route as RouteIcon } from 'lucide-react';

function ActiveRouteOverlay({ origin, destination, onRouteSummary }) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef([]);
  useEffect(() => {
    if (!routesLib || !map) return;
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    let cancelled = false;
    const request = {
      origin,
      destination,
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    };
    routesLib.Route.computeRoutes(request)
      .then(({ routes }) => {
        if (cancelled || !routes || routes.length === 0) return;
        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline) => {
          polyline.setOptions({
            strokeColor: '#DC2626',
            strokeWeight: 5,
            strokeOpacity: 0.9,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;
        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport);
        }
        const meters = primaryRoute.distanceMeters ?? 0;
        const millis = primaryRoute.durationMillis ?? 0;
        onRouteSummary({
          distanceKm: (meters / 1000).toFixed(2),
          durationMins: Math.max(1, Math.round(millis / 60000)),
        });
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.toLowerCase().includes('quota')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onRouteSummary(null);
      });
    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [routesLib, map, origin.lat, origin.lng, destination.lat, destination.lng, onRouteSummary]);
  return null;
}

function haversineFallback(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  const km = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return {
    distanceKm: km.toFixed(2),
    durationMins: Math.max(2, Math.round((km / 28) * 60)),
  };
}

function RouteFallbackView({ hospitalName, donorMaskedName, displayStats }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">Live Donor-to-Hospital Telemetry</h4>
          <p className="text-xs text-slate-600">
            {hospitalName} · {donorMaskedName || 'Awaiting donor'}
          </p>
        </div>
        {displayStats && (
          <div className="flex items-center gap-4 font-mono text-xs text-slate-800 tabular-nums">
            <span className="inline-flex items-center gap-1">
              <RouteIcon className="h-3.5 w-3.5 text-red-600" />
              {displayStats.distanceKm} km
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-emerald-700" />~{displayStats.durationMins} mins
              ETA
            </span>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-6">
        <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
          <Navigation className="h-4 w-4" />
          <span>{donorMaskedName || 'Matched Donor'}</span>
        </div>
        <div className="mx-4 h-0.5 flex-1 border-t-2 border-dashed border-red-400" />
        <div className="text-right text-xs font-semibold text-red-700">{hospitalName}</div>
      </div>
    </div>
  );
}

function RouteGoogleMapCanvas({
  hospitalName,
  hospitalPos,
  donorPos,
  donorMaskedName,
  fallbackStats,
}) {
  const apiIsLoaded = useApiIsLoaded();
  const [routeSummary, setRouteSummary] = useState(null);
  const displayStats = routeSummary || fallbackStats;
  if (!apiIsLoaded) {
    return (
      <RouteFallbackView
        hospitalName={hospitalName}
        donorMaskedName={donorMaskedName}
        displayStats={displayStats}
      />
    );
  }
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="h-[320px] w-full">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={hospitalPos}
          defaultZoom={13}
          gestureHandling="greedy"
          style={{ width: '100%', height: '100%' }}
        >
          <AdvancedMarker position={hospitalPos} title={hospitalName}>
            <Pin background="#DC2626" borderColor="#FFFFFF" glyphColor="#FFFFFF">
              <span className="text-[10px] font-bold text-white">H</span>
            </Pin>
          </AdvancedMarker>

          {donorPos && (
            <>
              <AdvancedMarker position={donorPos} title={donorMaskedName || 'Matched Donor'}>
                <Pin background="#059669" borderColor="#FFFFFF" glyphColor="#FFFFFF">
                  <span className="text-[10px] font-bold text-white">D</span>
                </Pin>
              </AdvancedMarker>
              <ActiveRouteOverlay
                origin={donorPos}
                destination={hospitalPos}
                onRouteSummary={setRouteSummary}
              />
            </>
          )}
        </GoogleMap>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700">
        <span>
          D: {donorMaskedName || 'Donor'} · H: {hospitalName}
        </span>
        {displayStats && (
          <span className="font-mono font-semibold text-slate-900 tabular-nums">
            {displayStats.distanceKm} km · ~{displayStats.durationMins} mins drive
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Component: RouteTrackerMap
 * Purpose: Safely wraps Google Maps Route.computeRoutes() with an automatic telemetry fallback.
 */
export function RouteTrackerMap({
  hospitalName,
  hospitalLocation,
  donorLocation,
  donorMaskedName,
  mapsEnabled,
}) {
  const hospitalPos = {
    lat: hospitalLocation.coordinates[1],
    lng: hospitalLocation.coordinates[0],
  };
  const donorPos = donorLocation
    ? {
        lat: donorLocation.coordinates[1],
        lng: donorLocation.coordinates[0],
      }
    : null;
  const fallbackStats = donorPos
    ? haversineFallback(donorPos.lat, donorPos.lng, hospitalPos.lat, hospitalPos.lng)
    : null;
  if (!mapsEnabled) {
    return (
      <RouteFallbackView
        hospitalName={hospitalName}
        donorMaskedName={donorMaskedName}
        displayStats={fallbackStats}
      />
    );
  }
  return (
    <RouteGoogleMapCanvas
      hospitalName={hospitalName}
      hospitalPos={hospitalPos}
      donorPos={donorPos}
      donorMaskedName={donorMaskedName}
      fallbackStats={fallbackStats}
    />
  );
}
