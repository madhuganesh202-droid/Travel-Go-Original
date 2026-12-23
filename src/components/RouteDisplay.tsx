// Source: Google Maps Platform Code Assist
import { useEffect, useRef } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';

export interface RouteStep {
  instruction: string;
  maneuver: string | null;
  distanceMeters: number;
  distanceText: string | null;
  durationText: string | null;
  startLocation: google.maps.LatLngLiteral | null;
  endLocation: google.maps.LatLngLiteral | null;
  path: google.maps.LatLngLiteral[];
  transitLineName?: string | null;
  transitHeadsign?: string | null;
  departureStop?: string | null;
  arrivalStop?: string | null;
  stopCount?: number | null;
}

export interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
  steps: RouteStep[];
}

interface RouteDisplayProps {
  origin: string | google.maps.LatLngLiteral;
  destination: string | google.maps.LatLngLiteral;
  travelMode: google.maps.TravelModeString;
  intermediates?: Array<string | google.maps.LatLngLiteral>;
  strokeColor?: string;
  strokeWeight?: number;
  activeStepIndex?: number | null;
  fitTrigger?: number;
  onLoadingChange?: (loading: boolean) => void;
  onRouteSummary?: (summary: RouteSummary | null) => void;
  onError?: (message: string | null) => void;
}

type ComputeRoutesPromise = ReturnType<typeof google.maps.routes.Route.computeRoutes>;

function serializeRouteEndpoint(value: string | google.maps.LatLngLiteral): string {
  if (typeof value === 'string') return value.trim();
  if (value?.lat != null && value?.lng != null) {
    return `${value.lat.toFixed(5)},${value.lng.toFixed(5)}`;
  }
  return '';
}

function toLatLngLiteral(
  loc: google.maps.LatLngAltitude | google.maps.routes.DirectionalLocation | null | undefined
): google.maps.LatLngLiteral | null {
  if (!loc) return null;
  const lat = typeof loc.lat === 'number' ? loc.lat : null;
  const lng = typeof loc.lng === 'number' ? loc.lng : null;
  if (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }
  return { lat, lng };
}

function isQuotaError(err: unknown): boolean {
  const msg = String(err instanceof Error ? err.message : err ?? '');
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('OverQuotaMapError') ||
    msg.includes('QuotaExceededError') ||
    msg.includes('429')
  );
}

/**
 * Computes a route using the modern Routes library (Route.computeRoutes),
 * renders directional polylines with forward arrows and an outer casing,
 * surfaces turn-by-turn steps, highlights the active step segment, and fits map bounds.
 */
export function RouteDisplay({
  origin,
  destination,
  travelMode,
  intermediates,
  strokeColor = '#1D4ED8',
  strokeWeight = 6,
  activeStepIndex = null,
  fitTrigger = 0,
  onLoadingChange,
  onRouteSummary,
  onError,
}: RouteDisplayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const casingPolylinesRef = useRef<google.maps.Polyline[]>([]);
  const highlightPolylineRef = useRef<google.maps.Polyline | null>(null);
  const lastViewportRef = useRef<google.maps.LatLngBounds | null>(null);
  const lastStepsRef = useRef<RouteStep[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: ComputeRoutesPromise } | null>(null);

  const originRef = useRef(origin);
  const destinationRef = useRef(destination);
  const intermediatesRef = useRef(intermediates);
  const onLoadingChangeRef = useRef(onLoadingChange);
  const onRouteSummaryRef = useRef(onRouteSummary);
  const onErrorRef = useRef(onError);
  const strokeColorRef = useRef(strokeColor);
  const strokeWeightRef = useRef(strokeWeight);

  useEffect(() => {
    originRef.current = origin;
    destinationRef.current = destination;
    intermediatesRef.current = intermediates;
    onLoadingChangeRef.current = onLoadingChange;
    onRouteSummaryRef.current = onRouteSummary;
    onErrorRef.current = onError;
    strokeColorRef.current = strokeColor;
    strokeWeightRef.current = strokeWeight;
  });

  const originKey = serializeRouteEndpoint(origin);
  const destinationKey = serializeRouteEndpoint(destination);
  const intermediatesKey =
    intermediates?.map(serializeRouteEndpoint).filter(Boolean).join('|') ?? '';

  const clearPolylines = () => {
    casingPolylinesRef.current.forEach((p) => p.setMap(null));
    casingPolylinesRef.current = [];
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    if (highlightPolylineRef.current) {
      highlightPolylineRef.current.setMap(null);
      highlightPolylineRef.current = null;
    }
  };

  useEffect(() => {
    if (!originKey || !destinationKey) {
      clearPolylines();
      lastViewportRef.current = null;
      lastStepsRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onRouteSummaryRef.current?.(null);
      onErrorRef.current?.(null);
      onLoadingChangeRef.current?.(false);
      return;
    }

    if (!routesLib || !map) {
      casingPolylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current.forEach((p) => p.setMap(null));
      return;
    }

    const requestKey = `${originKey}->${intermediatesKey}->${destinationKey}:${travelMode}`;
    if (lastFetchedKeyRef.current === requestKey) {
      casingPolylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      onLoadingChangeRef.current?.(false);
      return;
    }

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: ComputeRoutesPromise;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      clearPolylines();
      lastViewportRef.current = null;
      lastStepsRef.current = [];
      lastFetchedKeyRef.current = null;

      const waypointList = (intermediatesRef.current ?? []).filter(
        (wp) => serializeRouteEndpoint(wp) !== ''
      );

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: originRef.current,
        destination: destinationRef.current,
        ...(intermediatesKey && waypointList.length > 0
          ? { intermediates: waypointList.map((location) => ({ location })) }
          : {}),
        travelMode,
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    onErrorRef.current?.(null);
    onLoadingChangeRef.current?.(true);

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onLoadingChangeRef.current?.(false);

        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          onRouteSummaryRef.current?.(null);
          onErrorRef.current?.('No route found for the selected endpoints.');
          return;
        }

        // White outer casing for crisp route legibility over map roads & labels
        const casingPolylines = primaryRoute.createPolylines();
        casingPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#FFFFFF',
            strokeWeight: strokeWeightRef.current + 4,
            strokeOpacity: 0.92,
            zIndex: 1,
          });
          polyline.setMap(map);
        });
        casingPolylinesRef.current = casingPolylines;

        // Primary colored line with forward directional arrows pointing toward destination
        const arrowSymbol: google.maps.Symbol = {
          path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
          scale: 3,
          strokeColor: '#FFFFFF',
          strokeWeight: 1,
          fillColor: '#FFFFFF',
          fillOpacity: 0.95,
        };

        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: strokeColorRef.current,
            strokeWeight: strokeWeightRef.current,
            strokeOpacity: 0.95,
            zIndex: 2,
            icons: [
              {
                icon: arrowSymbol,
                offset: '36px',
                repeat: '92px',
              },
            ],
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          lastViewportRef.current = primaryRoute.viewport;
          map.fitBounds(primaryRoute.viewport, {
            top: 72,
            right: 48,
            bottom: 52,
            left: 48,
          });
        }

        const steps: RouteStep[] = [];
        for (const leg of primaryRoute.legs ?? []) {
          for (const s of leg.steps ?? []) {
            const transit = s.transitDetails;
            const transitLine = transit?.transitLine;
            const lineLabel = transitLine?.shortName || transitLine?.name || null;
            const startLoc = toLatLngLiteral(s.startLocation);
            const endLoc = toLatLngLiteral(s.endLocation);
            const stepPath: google.maps.LatLngLiteral[] = [];
            for (const pt of s.path ?? []) {
              const lit = toLatLngLiteral(pt);
              if (lit) stepPath.push(lit);
            }
            const fallbackInstruction = lineLabel
              ? `Take ${lineLabel}${transit?.headsign ? ` toward ${transit.headsign}` : ''}`
              : transit?.arrivalStop?.name
                ? `Continue to ${transit.arrivalStop.name}`
                : 'Continue along the route';

            steps.push({
              instruction: (s.instructions || fallbackInstruction).trim(),
              maneuver: s.maneuver ?? (transit ? 'TRANSIT' : null),
              distanceMeters: s.distanceMeters ?? 0,
              distanceText: s.localizedValues?.distance ?? null,
              durationText: s.localizedValues?.staticDuration ?? null,
              startLocation: startLoc,
              endLocation: endLoc,
              path: stepPath,
              transitLineName: lineLabel,
              transitHeadsign: transit?.headsign ?? null,
              departureStop: transit?.departureStop?.name ?? null,
              arrivalStop: transit?.arrivalStop?.name ?? null,
              stopCount: typeof transit?.stopCount === 'number' ? transit.stopCount : null,
            });
          }
        }
        lastStepsRef.current = steps;

        onRouteSummaryRef.current?.({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
          steps,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        // Keep key latched so failed or quota-limited calls never auto-retry
        lastFetchedKeyRef.current = requestKey;
        onLoadingChangeRef.current?.(false);
        onRouteSummaryRef.current?.(null);

        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          onErrorRef.current?.('Route quota reached. Please try again later.');
          return;
        }

        console.error('Error computing routes:', err);
        onErrorRef.current?.(
          err instanceof Error ? err.message : 'Unable to compute route right now.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destinationKey, intermediatesKey, travelMode]);

  // Highlight selected turn-by-turn step segment & pan map smoothly to the maneuver
  useEffect(() => {
    if (highlightPolylineRef.current) {
      highlightPolylineRef.current.setMap(null);
      highlightPolylineRef.current = null;
    }
    if (!map || activeStepIndex === null || activeStepIndex === undefined) return;
    const step = lastStepsRef.current[activeStepIndex];
    if (!step) return;

    const highlightPath =
      step.path.length >= 2
        ? step.path
        : step.startLocation && step.endLocation
          ? [step.startLocation, step.endLocation]
          : [];

    if (highlightPath.length >= 2) {
      highlightPolylineRef.current = new google.maps.Polyline({
        path: highlightPath,
        strokeColor: '#F59E0B',
        strokeWeight: strokeWeightRef.current + 3,
        strokeOpacity: 1,
        zIndex: 5,
        map,
      });
    }

    if (step.startLocation) {
      map.panTo(step.startLocation);
      const currentZoom = map.getZoom() ?? 10;
      if (currentZoom < 13) map.setZoom(13);
    }
  }, [map, activeStepIndex]);

  // Re-fit entire route viewport when requested by parent
  useEffect(() => {
    if (!map || !fitTrigger || !lastViewportRef.current) return;
    map.fitBounds(lastViewportRef.current, {
      top: 72,
      right: 48,
      bottom: 52,
      left: 48,
    });
  }, [map, fitTrigger]);

  useEffect(() => {
    return () => {
      clearPolylines();
    };
  }, []);

  return null;
}

interface FlightArcPolylineProps {
  origin: google.maps.LatLngLiteral;
  destination: google.maps.LatLngLiteral;
  strokeColor?: string;
}

/**
 * Draws a geodesic dashed arc connecting two airports or rail hubs without
 * invoking road routing APIs.
 */
export function FlightArcPolyline({
  origin,
  destination,
  strokeColor = '#2563EB',
}: FlightArcPolylineProps) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');

  useEffect(() => {
    if (!map || !coreLib) return;

    const line = new google.maps.Polyline({
      path: [origin, destination],
      geodesic: true,
      strokeColor,
      strokeOpacity: 0,
      icons: [
        {
          icon: {
            path: 'M 0,-1 0,1',
            strokeOpacity: 0.9,
            strokeWeight: 3,
            scale: 3,
          },
          offset: '0',
          repeat: '12px',
        },
      ],
      map,
    });

    const bounds = new coreLib.LatLngBounds();
    bounds.extend(origin);
    bounds.extend(destination);
    map.fitBounds(bounds, 56);

    return () => {
      line.setMap(null);
    };
  }, [map, coreLib, origin.lat, origin.lng, destination.lat, destination.lng, strokeColor]);

  return null;
}
