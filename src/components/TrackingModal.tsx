import { useEffect, useMemo, useState } from 'react';
import { AdvancedMarker, Map as GoogleMap, Pin } from '@vis.gl/react-google-maps';
import { Clock, ExternalLink, MapPin, Navigation, Radio, X } from 'lucide-react';
import { getCoordsForCity } from '../data/catalog';
import type { RouteOption } from '../types';
import { FlightArcPolyline, RouteDisplay, type RouteSummary } from './RouteDisplay';

interface TrackingModalProps {
  open: boolean;
  route: RouteOption | null;
  apiKeyAvailable?: boolean;
  onClose: () => void;
}

export function TrackingModal({
  open,
  route,
  apiKeyAvailable = false,
  onClose,
}: TrackingModalProps) {
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  useEffect(() => {
    setRouteSummary(null);
    setRouteError(null);
  }, [route?.id, open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const originCoords = useMemo(
    () => (route ? getCoordsForCity(route.origin) : undefined),
    [route]
  );
  const destinationCoords = useMemo(
    () => (route ? getCoordsForCity(route.destination) : undefined),
    [route]
  );

  if (!open || !route) return null;

  const activeIndex = Math.min(
    route.stops.length - 1,
    Math.floor((route.progressPercent / 100) * route.stops.length)
  );

  const canRenderMap = apiKeyAvailable && originCoords && destinationCoords;
  const externalMapUrl =
    originCoords && destinationCoords
      ? `https://www.google.com/maps/dir/?api=1&origin=${originCoords.lat},${originCoords.lng}&destination=${destinationCoords.lat},${destinationCoords.lng}&travelmode=${route.category === 'train' ? 'transit' : 'driving'}`
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tracking-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-[#E2E8F0] shadow-[0_24px_60px_-16px_rgba(15,23,42,0.28)] animate-modal-in">
        <div className="sticky top-0 z-10 bg-white px-6 py-4 border-b border-[#E2E8F0] flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#2563EB] inline-flex items-center gap-1.5 mb-1">
              <Radio className="w-3.5 h-3.5" aria-hidden="true" />
              Live Route Status
            </p>
            <h2 id="tracking-modal-title" className="text-xl font-bold text-[#0F172A] tracking-tight">
              {route.operator} · {route.code}
            </h2>
            <p className="text-sm text-[#64748B] mt-0.5">
              {route.origin} → {route.destination}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tracking dialog"
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Interactive Google Route Map */}
          {canRenderMap ? (
            <div className="rounded-xl border border-[#E2E8F0] overflow-hidden bg-[#F8FAFC]">
              <div className="h-[240px] w-full relative">
                <GoogleMap
                  defaultCenter={{
                    lat: (originCoords.lat + destinationCoords.lat) / 2,
                    lng: (originCoords.lng + destinationCoords.lng) / 2,
                  }}
                  defaultZoom={6}
                  mapId="DEMO_MAP_ID"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  gestureHandling="greedy"
                  fullscreenControl={false}
                  streetViewControl={false}
                  mapTypeControl={false}
                  className="w-full h-full"
                >
                  <AdvancedMarker position={originCoords} title={route.origin}>
                    <Pin background="#0F172A" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
                  </AdvancedMarker>
                  <AdvancedMarker position={destinationCoords} title={route.destination}>
                    <Pin background="#2563EB" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
                  </AdvancedMarker>

                  {route.category === 'bus' ? (
                    <RouteDisplay
                      origin={originCoords}
                      destination={destinationCoords}
                      travelMode="DRIVING"
                      onRouteSummary={setRouteSummary}
                      onError={setRouteError}
                    />
                  ) : (
                    <FlightArcPolyline
                      origin={originCoords}
                      destination={destinationCoords}
                      strokeColor={route.category === 'flight' ? '#2563EB' : '#059669'}
                    />
                  )}
                </GoogleMap>
              </div>
              <div className="px-3.5 py-2.5 bg-white border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                <span>
                  {route.category === 'bus'
                    ? routeSummary
                      ? `Road route: ${(routeSummary.distanceMeters / 1000).toFixed(0)} km · Est. ${Math.round(routeSummary.durationMillis / 3600000)}h`
                      : routeError ?? 'Showing highway route on Google Maps'
                    : route.category === 'flight'
                      ? 'Direct flight corridor overview'
                      : 'Direct rail corridor overview'}
                </span>
                {externalMapUrl && route.category !== 'flight' ? (
                  <a
                    href={externalMapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
                  >
                    Open in Maps
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Status summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] p-4">
            <div>
              <p className="text-xs text-[#64748B] flex items-center gap-1">
                <Navigation className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                Current Position
              </p>
              <p className="text-sm font-semibold text-[#0F172A] mt-1">{route.currentLocation}</p>
            </div>
            <div>
              <p className="text-xs text-[#64748B] flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                ETA to Next Stop
              </p>
              <p className="text-sm font-semibold text-[#0F172A] mt-1 tabular-nums">
                {route.etaMinutes} min · {route.nextStop}
              </p>
            </div>
          </div>

          {/* Progress bar */}
          <div>
            <div className="flex items-center justify-between text-xs text-[#64748B] mb-2">
              <span>{route.departureTime} Departure</span>
              <span className="font-semibold text-[#0F172A] tabular-nums">
                {route.progressPercent}% Complete
              </span>
              <span>{route.arrivalTime} Arrival</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#2563EB] transition-all duration-500"
                style={{ width: `${Math.max(4, route.progressPercent)}%` }}
              />
            </div>
          </div>

          {/* Stops Timeline */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-[#475569]">Route Stops</p>
            <ol className="space-y-3">
              {route.stops.map((stop, idx) => {
                const isPassed = idx < activeIndex || route.progressPercent >= 100;
                const isCurrent =
                  idx === activeIndex && route.progressPercent > 0 && route.progressPercent < 100;
                return (
                  <li key={stop} className="flex items-center gap-3">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-semibold ${
                        isCurrent
                          ? 'bg-[#2563EB] text-white'
                          : isPassed
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#F1F5F9] text-[#64748B]'
                      }`}
                    >
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <span
                      className={`text-sm ${
                        isCurrent
                          ? 'font-bold text-[#0F172A]'
                          : isPassed
                            ? 'text-[#334155]'
                            : 'text-[#64748B]'
                      }`}
                    >
                      {stop}
                    </span>
                    <span className="ml-auto text-xs text-[#64748B]">
                      {isCurrent ? 'In Transit' : isPassed ? 'Passed' : 'Upcoming'}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
