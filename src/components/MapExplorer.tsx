import { useEffect, useMemo, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  ArrowLeftRight,
  ArrowUp,
  ArrowUpRight,
  Building2,
  Bus,
  Car,
  Clock,
  CornerUpLeft,
  CornerUpRight,
  ExternalLink,
  Flag,
  LocateFixed,
  MapPin,
  Maximize2,
  Navigation,
  RotateCcw,
  Route as RouteIcon,
  Star,
  X,
} from 'lucide-react';
import { CITY_COORDS } from '../data/catalog';
import { TRAVEL_LOCATIONS } from '../data/locations';
import type { HotelOption, LatLngCoords, RouteOption } from '../types';
import { RouteDisplay, type RouteStep, type RouteSummary } from './RouteDisplay';

const INDIA_CENTER: LatLngCoords = { lat: 19.5, lng: 76.5 };

interface MapExplorerProps {
  hotels: HotelOption[];
  routes: RouteOption[];
  apiKeyAvailable: boolean;
  initialFocusHotel?: HotelOption | null;
  onClearInitialFocus?: () => void;
  onBookHotel: (hotel: HotelOption) => void;
}

interface HotelMarkerProps {
  hotel: HotelOption;
  selected: boolean;
  onSelect: (hotel: HotelOption) => void;
  onNavigate: (hotel: HotelOption) => void;
  onBook: (hotel: HotelOption) => void;
}

function HotelMarkerWithInfo({
  hotel,
  selected,
  onSelect,
  onNavigate,
  onBook,
}: HotelMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const isLuxury = hotel.tier === 'Luxury';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: hotel.lat, lng: hotel.lng }}
        title={hotel.name}
        onClick={() => onSelect(hotel)}
      >
        <Pin
          background={selected ? '#DC2626' : isLuxury ? '#2563EB' : '#059669'}
          borderColor="#FFFFFF"
          glyphColor="#FFFFFF"
          scale={selected ? 1.2 : 1}
        />
      </AdvancedMarker>

      {selected && marker ? (
        <InfoWindow anchor={marker} onCloseClick={() => onSelect(hotel)} maxWidth={280}>
          <div className="p-0.5 text-[#0F172A] max-w-[260px]">
            <div className="aspect-[16/10] w-full overflow-hidden rounded-lg bg-[#F1F5F9] mb-2">
              <img
                src={hotel.imageUrl}
                alt={hotel.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
              <span className="font-semibold text-[#334155]">{hotel.tier}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-0.5 font-semibold text-[#0F172A] tabular-nums">
                <Star className="w-3 h-3 text-[#D97706] fill-[#D97706]" aria-hidden="true" />
                {hotel.rating.toFixed(1)}
              </span>
            </div>
            <h3 className="text-sm font-bold text-[#0F172A] leading-snug mt-0.5">{hotel.name}</h3>
            <p className="text-xs text-[#64748B] mt-0.5">{hotel.area}</p>
            <p className="text-sm font-bold text-[#0F172A] mt-1.5 tabular-nums">
              ₹{hotel.pricePerNight.toLocaleString('en-IN')}
              <span className="text-[11px] font-normal text-[#64748B]"> / night</span>
            </p>
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate(hotel)}
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#2563EB] text-xs font-semibold cursor-pointer"
              >
                <Navigation className="w-3 h-3" aria-hidden="true" />
                Directions
              </button>
              <button
                type="button"
                onClick={() => onBook(hotel)}
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
              >
                Book Stay
              </button>
            </div>
          </div>
        </InfoWindow>
      ) : null}
    </>
  );
}

function MapViewportController({
  target,
  zoom,
}: {
  target: LatLngCoords | null;
  zoom: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map || !target) return;
    map.panTo(target);
    map.setZoom(zoom);
  }, [map, target?.lat, target?.lng, zoom]);

  return null;
}

function renderManeuverIcon(maneuver: string | null) {
  const m = (maneuver || '').toUpperCase();
  if (m === 'TRANSIT') return <Bus className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />;
  if (m.includes('UTURN')) return <RotateCcw className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />;
  if (m.includes('LEFT')) return <CornerUpLeft className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />;
  if (m.includes('RIGHT') && m.includes('SLIGHT'))
    return <ArrowUpRight className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />;
  if (m.includes('RIGHT')) return <CornerUpRight className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />;
  if (m.includes('DEPART') || m.includes('STRAIGHT'))
    return <ArrowUp className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />;
  return <Navigation className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />;
}

export function MapExplorer({
  hotels,
  routes,
  apiKeyAvailable,
  initialFocusHotel,
  onClearInitialFocus,
  onBookHotel,
}: MapExplorerProps) {
  const [panelMode, setPanelMode] = useState<'hotels' | 'directions'>('hotels');
  const [cityFilter, setCityFilter] = useState<string>('All');
  const [selectedHotelId, setSelectedHotelId] = useState<string | null>(null);
  const [panTarget, setPanTarget] = useState<{ coords: LatLngCoords; zoom: number } | null>(null);

  // Navigation state
  const [originKey, setOriginKey] = useState<string>('city:Hyderabad');
  const [userCoords, setUserCoords] = useState<LatLngCoords | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [destinationKey, setDestinationKey] = useState<string>('');
  const [travelMode, setTravelMode] = useState<google.maps.TravelModeString>('DRIVING');
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [activeStepIndex, setActiveStepIndex] = useState<number | null>(null);
  const [fitTrigger, setFitTrigger] = useState(0);

  useEffect(() => {
    if (!initialFocusHotel) return;
    setPanelMode('hotels');
    setCityFilter('All');
    setSelectedHotelId(initialFocusHotel.id);
    setPanTarget({
      coords: { lat: initialFocusHotel.lat, lng: initialFocusHotel.lng },
      zoom: 14,
    });
    onClearInitialFocus?.();
  }, [initialFocusHotel, onClearInitialFocus]);

  const hotelCities = useMemo(() => {
    const unique = Array.from(new Set(hotels.map((h) => h.city))).sort();
    return ['All', ...unique];
  }, [hotels]);

  const filteredHotels = useMemo(() => {
    if (cityFilter === 'All') return hotels;
    return hotels.filter((h) => h.city === cityFilter);
  }, [hotels, cityFilter]);

  const selectedHotel = useMemo(
    () => hotels.find((h) => h.id === selectedHotelId) ?? null,
    [hotels, selectedHotelId]
  );

  function resolvePoint(key: string): { label: string; coords: LatLngCoords } | null {
    if (!key) return null;
    if (key === '__user__' && userCoords) {
      return { label: 'My Location', coords: userCoords };
    }
    if (key.startsWith('hotel:')) {
      const id = key.slice('hotel:'.length);
      const hotel = hotels.find((h) => h.id === id);
      if (hotel) return { label: hotel.name, coords: { lat: hotel.lat, lng: hotel.lng } };
      return null;
    }
    if (key.startsWith('city:')) {
      const city = key.slice('city:'.length);
      const coords = CITY_COORDS[city];
      if (coords) return { label: city, coords };
    }
    return null;
  }

  const resolvedOrigin = useMemo(() => resolvePoint(originKey), [originKey, userCoords, hotels]);
  const resolvedDestination = useMemo(
    () => resolvePoint(destinationKey),
    [destinationKey, userCoords, hotels]
  );

  const popularTransitRoutes = useMemo(
    () => routes.filter((r) => r.category !== 'flight').slice(0, 4),
    [routes]
  );

  function handleSelectHotel(hotel: HotelOption) {
    setSelectedHotelId((prev) => (prev === hotel.id ? null : hotel.id));
    setPanTarget({ coords: { lat: hotel.lat, lng: hotel.lng }, zoom: 13 });
  }

  function handleNavigateToHotel(hotel: HotelOption) {
    setDestinationKey(`hotel:${hotel.id}`);
    setPanelMode('directions');
    setSelectedHotelId(hotel.id);
    setActiveStepIndex(null);
    setRouteError(null);
  }

  function handleSwapEndpoints() {
    if (!originKey && !destinationKey) return;
    const prevOrigin = originKey;
    const prevDest = destinationKey;
    setOriginKey(prevDest || 'city:Hyderabad');
    setDestinationKey(prevOrigin);
    setActiveStepIndex(null);
    setRouteError(null);
  }

  function handleUseMyLocation() {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported in this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserCoords(coords);
        setOriginKey('__user__');
        setActiveStepIndex(null);
        setRouteError(null);
        if (!destinationKey && selectedHotel) {
          setDestinationKey(`hotel:${selectedHotel.id}`);
        }
        setPanelMode('directions');
        setPanTarget({ coords, zoom: 12 });
        setLocating(false);
      },
      () => {
        setLocating(false);
        setGeoError('Location permission denied. Pick a starting city or hotel instead.');
        setPanelMode('directions');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function handleCityFilter(city: string) {
    setCityFilter(city);
    setSelectedHotelId(null);
    if (city === 'All') {
      setPanTarget({ coords: INDIA_CENTER, zoom: 5 });
    } else if (CITY_COORDS[city]) {
      setPanTarget({ coords: CITY_COORDS[city], zoom: 12 });
    }
  }

  function handleSelectStep(idx: number) {
    setActiveStepIndex((prev) => {
      if (prev === idx) {
        setFitTrigger((c) => c + 1);
        return null;
      }
      return idx;
    });
  }

  const externalDirectionsUrl = useMemo(() => {
    if (!resolvedOrigin || !resolvedDestination) return null;
    const modeParam = travelMode === 'TRANSIT' ? 'transit' : 'driving';
    return `https://www.google.com/maps/dir/?api=1&origin=${resolvedOrigin.coords.lat},${resolvedOrigin.coords.lng}&destination=${resolvedDestination.coords.lat},${resolvedDestination.coords.lng}&travelmode=${modeParam}`;
  }, [resolvedOrigin, resolvedDestination, travelMode]);

  const activeStep: RouteStep | null =
    activeStepIndex !== null && routeSummary?.steps?.[activeStepIndex]
      ? routeSummary.steps[activeStepIndex]
      : null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
            Interactive Map &amp; Directions
          </h1>
          <p className="text-sm text-[#1E3A5F] mt-1">
            Select your starting location and destination to get clear arrow-guided routes and step-by-step directions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
            {locating ? 'Locating...' : 'Use my location'}
          </button>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/95 border border-white/80 shadow-xs">
            <button
              type="button"
              onClick={() => setPanelMode('hotels')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                panelMode === 'hotels'
                  ? 'bg-[#EFF6FF] text-[#2563EB]'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Building2 className="w-4 h-4" aria-hidden="true" />
              Hotels
            </button>
            <button
              type="button"
              onClick={() => setPanelMode('directions')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                panelMode === 'directions'
                  ? 'bg-[#EFF6FF] text-[#2563EB]'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <RouteIcon className="w-4 h-4" aria-hidden="true" />
              Directions
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Sidebar Controls */}
        <aside className="lg:col-span-4 bg-white/95 rounded-2xl border border-[#E2E8F0] shadow-[0_12px_32px_-14px_rgba(30,64,175,0.2)] overflow-hidden flex flex-col max-h-[620px]">
          {panelMode === 'hotels' ? (
            <>
              <div className="p-4 border-b border-[#F1F5F9]">
                <p className="text-xs font-semibold text-[#64748B] mb-2">Filter stays by city</p>
                <div className="flex flex-wrap gap-1.5">
                  {hotelCities.map((city) => (
                    <button
                      key={city}
                      type="button"
                      onClick={() => handleCityFilter(city)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        cityFilter === city
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
                      }`}
                    >
                      {city}
                    </button>
                  ))}
                </div>
                <div className="mt-3 flex items-center gap-4 text-[11px] text-[#64748B]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]" />
                    Luxury
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#059669]" />
                    Budget
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" />
                    Selected
                  </span>
                </div>
              </div>

              <div className="p-3 space-y-2.5 overflow-y-auto flex-1">
                {filteredHotels.map((hotel) => {
                  const isActive = selectedHotelId === hotel.id;
                  return (
                    <div
                      key={hotel.id}
                      onClick={() => handleSelectHotel(hotel)}
                      className={`p-2.5 rounded-xl border transition-all cursor-pointer flex gap-3 ${
                        isActive
                          ? 'border-[#2563EB] bg-[#EFF6FF]/60 shadow-xs'
                          : 'border-[#E2E8F0] hover:border-[#CBD5E1] bg-white'
                      }`}
                    >
                      <img
                        src={hotel.imageUrl}
                        alt={hotel.name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-20 h-20 rounded-lg object-cover shrink-0 bg-[#F1F5F9]"
                      />
                      <div className="min-w-0 flex-1 flex flex-col">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
                          <span className="font-medium truncate">
                            {hotel.city} · {hotel.tier}
                          </span>
                          <span className="inline-flex items-center gap-0.5 font-semibold text-[#0F172A] shrink-0 tabular-nums">
                            <Star className="w-3 h-3 text-[#D97706] fill-[#D97706]" aria-hidden="true" />
                            {hotel.rating.toFixed(1)}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-[#0F172A] truncate mt-0.5">{hotel.name}</p>
                        <p className="text-xs font-bold text-[#0F172A] mt-auto tabular-nums">
                          ₹{hotel.pricePerNight.toLocaleString('en-IN')}
                          <span className="font-normal text-[#64748B]"> / night</span>
                        </p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleNavigateToHotel(hotel);
                            }}
                            className="text-[11px] font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Navigation className="w-3 h-3" aria-hidden="true" />
                            Get directions
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onBookHotel(hotel);
                            }}
                            className="text-[11px] font-semibold text-[#0F172A] hover:text-[#2563EB] cursor-pointer ml-auto"
                          >
                            Book →
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
              {/* Origin / Swap / Destination */}
              <div className="space-y-2">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="nav-origin" className="text-xs font-semibold text-[#475569]">
                      From (Your Location)
                    </label>
                    <button
                      type="button"
                      onClick={handleUseMyLocation}
                      disabled={locating}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer disabled:opacity-60"
                    >
                      <LocateFixed className="w-3 h-3" aria-hidden="true" />
                      {locating ? 'Locating...' : 'GPS'}
                    </button>
                  </div>
                  <select
                    id="nav-origin"
                    value={originKey}
                    onChange={(e) => {
                      setOriginKey(e.target.value);
                      setActiveStepIndex(null);
                      setRouteError(null);
                    }}
                    className="w-full h-10 px-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-medium text-[#0F172A] focus:bg-white focus:border-[#2563EB] outline-none"
                  >
                    {userCoords ? <option value="__user__">My Current Location (GPS)</option> : null}
                    <optgroup label="Cities, Airports & Hubs">
                      {TRAVEL_LOCATIONS.map((loc) => (
                        <option key={loc.city} value={`city:${loc.city}`}>
                          {loc.city}, {loc.state} ({loc.airport.code})
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="TravelGo Hotels">
                      {hotels.map((hotel) => (
                        <option key={hotel.id} value={`hotel:${hotel.id}`}>
                          {hotel.name} ({hotel.city})
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  {geoError ? <p className="text-[11px] text-[#DC2626] mt-1">{geoError}</p> : null}
                </div>

                <div className="flex items-center gap-2">
                  <div className="h-px flex-1 bg-[#E2E8F0]" />
                  <button
                    type="button"
                    onClick={handleSwapEndpoints}
                    disabled={!destinationKey}
                    aria-label="Swap starting location and destination"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[11px] font-semibold text-[#475569] hover:text-[#2563EB] disabled:opacity-45 cursor-pointer transition-colors"
                  >
                    <ArrowLeftRight className="w-3 h-3" aria-hidden="true" />
                    Swap
                  </button>
                  <div className="h-px flex-1 bg-[#E2E8F0]" />
                </div>

                <div>
                  <label htmlFor="nav-destination" className="block text-xs font-semibold text-[#475569] mb-1">
                    To (Destination)
                  </label>
                  <select
                    id="nav-destination"
                    value={destinationKey}
                    onChange={(e) => {
                      setDestinationKey(e.target.value);
                      setActiveStepIndex(null);
                      setRouteError(null);
                    }}
                    className="w-full h-10 px-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-medium text-[#0F172A] focus:bg-white focus:border-[#2563EB] outline-none"
                  >
                    <option value="">Select destination...</option>
                    <optgroup label="TravelGo Hotels">
                      {hotels.map((hotel) => (
                        <option key={hotel.id} value={`hotel:${hotel.id}`}>
                          {hotel.name} ({hotel.city})
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Cities, Airports & Hubs">
                      {TRAVEL_LOCATIONS.map((loc) => (
                        <option key={loc.city} value={`city:${loc.city}`}>
                          {loc.city}, {loc.state} ({loc.airport.code})
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>
              </div>

              {/* Travel Mode Segmented Buttons */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F1F5F9]">
                {(
                  [
                    { id: 'DRIVING', label: 'Drive', Icon: Car },
                    { id: 'TRANSIT', label: 'Transit', Icon: Bus },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const active = travelMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setTravelMode(id);
                        setActiveStepIndex(null);
                      }}
                      className={`py-1.5 px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-[#1D4ED8] shadow-xs'
                          : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Route Summary & Turn-by-Turn Steps */}
              {routeLoading ? (
                <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-xs font-medium text-[#1D4ED8]">
                  Finding the clearest route and turn-by-turn directions...
                </div>
              ) : routeError ? (
                <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                  {routeError}
                </div>
              ) : routeSummary && resolvedOrigin && resolvedDestination ? (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-[#EFF6FF]/70 border border-[#BFDBFE] space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-[#1E40AF] truncate">
                          {resolvedOrigin.label} → {resolvedDestination.label}
                        </p>
                        <div className="flex items-baseline gap-2.5 mt-0.5 tabular-nums">
                          <span className="text-lg font-bold text-[#0F172A]">
                            {formatDistance(routeSummary.distanceMeters)}
                          </span>
                          <span className="text-xs font-semibold text-[#1D4ED8] inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            {formatDuration(routeSummary.durationMillis)}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setDestinationKey('');
                          setRouteSummary(null);
                          setActiveStepIndex(null);
                          setRouteError(null);
                        }}
                        aria-label="Clear route"
                        className="p-1 rounded-lg text-[#475569] hover:text-[#0F172A] hover:bg-white cursor-pointer shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveStepIndex(null);
                          setFitTrigger((c) => c + 1);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#BFDBFE] text-[#1D4ED8] text-xs font-semibold cursor-pointer"
                      >
                        <Maximize2 className="w-3 h-3" aria-hidden="true" />
                        Full route
                      </button>
                      {externalDirectionsUrl ? (
                        <a
                          href={externalDirectionsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors"
                        >
                          Open in Google Maps
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                  </div>

                  {/* Step-by-Step Turn-by-Turn Instructions */}
                  {routeSummary.steps.length > 0 ? (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <p className="text-xs font-bold text-[#0F172A]">
                          Step-by-step directions ({routeSummary.steps.length})
                        </p>
                        <span className="text-[11px] text-[#64748B]">Click a step to highlight</span>
                      </div>
                      <ol className="divide-y divide-[#F1F5F9] rounded-xl border border-[#E2E8F0] overflow-hidden bg-white">
                        {routeSummary.steps.map((step, idx) => {
                          const isSelectedStep = activeStepIndex === idx;
                          return (
                            <li key={`${idx}-${step.distanceMeters}`}>
                              <button
                                type="button"
                                onClick={() => handleSelectStep(idx)}
                                className={`w-full text-left px-3 py-2.5 flex items-start gap-2.5 transition-colors cursor-pointer ${
                                  isSelectedStep
                                    ? 'bg-[#FFFBEB]'
                                    : 'hover:bg-[#F8FAFC]'
                                }`}
                              >
                                <span
                                  className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                    isSelectedStep
                                      ? 'bg-[#FEF3C7] border border-[#F59E0B]'
                                      : 'bg-[#EFF6FF]'
                                  }`}
                                >
                                  {renderManeuverIcon(step.maneuver)}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-xs font-medium text-[#0F172A] leading-snug">
                                    {step.instruction}
                                  </span>
                                  {step.transitLineName ? (
                                    <span className="block text-[11px] text-[#1D4ED8] mt-0.5">
                                      {step.departureStop ? `${step.departureStop} → ` : ''}
                                      {step.arrivalStop || step.transitHeadsign || step.transitLineName}
                                      {typeof step.stopCount === 'number' && step.stopCount > 0
                                        ? ` · ${step.stopCount} stop${step.stopCount > 1 ? 's' : ''}`
                                        : ''}
                                    </span>
                                  ) : null}
                                  <span className="block text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                                    {idx + 1}. {step.distanceText || formatDistance(step.distanceMeters)}
                                    {step.durationText ? ` · ${step.durationText}` : ''}
                                  </span>
                                </span>
                              </button>
                            </li>
                          );
                        })}
                        <li className="px-3 py-2.5 flex items-center gap-2.5 bg-[#F8FAFC]">
                          <span className="w-6 h-6 rounded-lg bg-[#DCFCE7] flex items-center justify-center shrink-0">
                            <Flag className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                          </span>
                          <span className="text-xs font-semibold text-[#0F172A] truncate">
                            Arrive at {resolvedDestination.label}
                          </span>
                        </li>
                      </ol>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569] leading-relaxed">
                  Select a destination above (or click any hotel pin on the map) to draw clear directional arrows and step-by-step turns from your location.
                </div>
              )}

              <div className="pt-2 border-t border-[#F1F5F9]">
                <p className="text-xs font-semibold text-[#64748B] mb-2">Quick route corridors</p>
                <div className="space-y-1.5">
                  {popularTransitRoutes.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setOriginKey(`city:${r.origin}`);
                        setDestinationKey(`city:${r.destination}`);
                        setTravelMode('DRIVING');
                        setActiveStepIndex(null);
                        setRouteError(null);
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
                    >
                      <span className="font-semibold text-[#0F172A]">
                        {r.origin} → {r.destination}
                      </span>
                      <span className="text-[#64748B] shrink-0">{r.duration}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] text-[11px] text-[#64748B]">
            Live directions powered by Google Maps Platform.
          </div>
        </aside>

        {/* Interactive Google Map Canvas */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#E2E8F0] shadow-[0_12px_32px_-14px_rgba(30,64,175,0.2)] overflow-hidden">
          {!apiKeyAvailable ? (
            <div className="h-[460px] lg:h-[620px] flex flex-col items-center justify-center p-8 text-center bg-[#F8FAFC]">
              <MapPin className="w-9 h-9 text-[#2563EB] mb-3" aria-hidden="true" />
              <p className="text-base font-bold text-[#0F172A]">Map unavailable</p>
              <p className="text-sm text-[#64748B] mt-1 max-w-sm">
                Google Maps API key is not configured yet for this workspace.
              </p>
            </div>
          ) : (
            <div className="w-full h-[460px] lg:h-[620px] relative">
              <GoogleMap
                defaultCenter={INDIA_CENTER}
                defaultZoom={5}
                mapId="DEMO_MAP_ID"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                gestureHandling="greedy"
                fullscreenControl={true}
                streetViewControl={false}
                mapTypeControl={false}
                className="w-full h-full"
              >
                <MapViewportController
                  target={panTarget?.coords ?? null}
                  zoom={panTarget?.zoom ?? 5}
                />

                {panelMode === 'hotels'
                  ? filteredHotels.map((hotel) => (
                      <HotelMarkerWithInfo
                        key={hotel.id}
                        hotel={hotel}
                        selected={selectedHotelId === hotel.id}
                        onSelect={handleSelectHotel}
                        onNavigate={handleNavigateToHotel}
                        onBook={onBookHotel}
                      />
                    ))
                  : null}

                {panelMode === 'directions' && resolvedOrigin ? (
                  <AdvancedMarker
                    position={resolvedOrigin.coords}
                    title={`Start: ${resolvedOrigin.label}`}
                  >
                    <Pin
                      background="#1D4ED8"
                      borderColor="#FFFFFF"
                      glyphColor="#FFFFFF"
                      glyphText="A"
                      scale={1.1}
                    />
                  </AdvancedMarker>
                ) : null}

                {panelMode === 'directions' && resolvedDestination ? (
                  <AdvancedMarker
                    position={resolvedDestination.coords}
                    title={`Destination: ${resolvedDestination.label}`}
                  >
                    <Pin
                      background="#DC2626"
                      borderColor="#FFFFFF"
                      glyphColor="#FFFFFF"
                      glyphText="B"
                      scale={1.2}
                    />
                  </AdvancedMarker>
                ) : null}

                {panelMode === 'directions' && activeStep?.startLocation ? (
                  <AdvancedMarker
                    position={activeStep.startLocation}
                    title={activeStep.instruction}
                  >
                    <Pin
                      background="#F59E0B"
                      borderColor="#FFFFFF"
                      glyphColor="#FFFFFF"
                      scale={0.9}
                    />
                  </AdvancedMarker>
                ) : null}

                {panelMode === 'directions' && resolvedOrigin && resolvedDestination ? (
                  <RouteDisplay
                    origin={resolvedOrigin.coords}
                    destination={resolvedDestination.coords}
                    travelMode={travelMode}
                    activeStepIndex={activeStepIndex}
                    fitTrigger={fitTrigger}
                    onLoadingChange={setRouteLoading}
                    onRouteSummary={setRouteSummary}
                    onError={setRouteError}
                  />
                ) : null}
              </GoogleMap>

              {/* Clear Floating Route Banner on Map Canvas */}
              {panelMode === 'directions' && resolvedOrigin && resolvedDestination && routeSummary ? (
                <div className="absolute top-3 left-3 right-14 sm:right-auto max-w-lg bg-white/95 rounded-xl border border-[#BFDBFE] shadow-md px-3.5 py-2 flex items-center gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F172A] truncate">
                      {activeStep
                        ? `Step ${activeStepIndex! + 1}: ${activeStep.instruction}`
                        : `${resolvedOrigin.label} → ${resolvedDestination.label}`}
                    </p>
                    <p className="text-[11px] text-[#475569] tabular-nums">
                      {formatDistance(routeSummary.distanceMeters)} ·{' '}
                      {formatDuration(routeSummary.durationMillis)}
                      {activeStep ? ' · Highlighted in amber' : ' · Follow blue arrows to destination'}
                    </p>
                  </div>
                  {activeStep ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveStepIndex(null);
                        setFitTrigger((c) => c + 1);
                      }}
                      className="text-[11px] font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Show all
                    </button>
                  ) : null}
                </div>
              ) : null}

              {panelMode === 'hotels' && selectedHotel ? (
                <div className="hidden sm:flex items-center gap-3 absolute bottom-4 left-4 right-4 max-w-md bg-white/95 rounded-xl border border-[#E2E8F0] shadow-lg p-3">
                  <img
                    src={selectedHotel.imageUrl}
                    alt={selectedHotel.name}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#0F172A] truncate">{selectedHotel.name}</p>
                    <p className="text-xs text-[#64748B] truncate">{selectedHotel.area}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleNavigateToHotel(selectedHotel)}
                    className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer shrink-0 inline-flex items-center gap-1"
                  >
                    <Navigation className="w-3 h-3" aria-hidden="true" />
                    Directions
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function formatDistance(distanceMeters: number): string {
  if (distanceMeters < 1000) return `${Math.max(1, Math.round(distanceMeters))} m`;
  return `${(distanceMeters / 1000).toFixed(1)} km`;
}

function formatDuration(durationMillis: number): string {
  const totalMinutes = Math.max(1, Math.round(durationMillis / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return `${hours} hr`;
  return `${hours}h ${mins}m`;
}
