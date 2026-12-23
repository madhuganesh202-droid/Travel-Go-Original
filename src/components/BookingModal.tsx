import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  CheckCircle2,
  Mail,
  MapPin,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api';
import { getBoardingOptions } from '../data/locations';
import type { BookingRecord, HotelOption, RouteOption, User } from '../types';
import {
  addDaysIso,
  formatReadableDate,
  getQuickDatePresets,
  getTodayIso,
} from '../utils/dates';
import { LocationPicker } from './LocationPicker';
import { SeatBlueprint } from './SeatBlueprint';

interface BookingModalProps {
  open: boolean;
  route: RouteOption | null;
  hotel: HotelOption | null;
  allRoutes?: RouteOption[];
  initialOrigin?: string;
  initialDestination?: string;
  defaultDate: string;
  defaultPassengers: number;
  user: User;
  onChangeRoute?: (route: RouteOption) => void;
  onLocationsChange?: (origin: string, destination: string) => void;
  onDateChange?: (date: string) => void;
  onClose: () => void;
  onConfirmed: (booking: BookingRecord) => void;
}

export function BookingModal({
  open,
  route,
  hotel,
  allRoutes = [],
  initialOrigin,
  initialDestination,
  defaultDate,
  defaultPassengers,
  user,
  onChangeRoute,
  onLocationsChange,
  onDateChange,
  onClose,
  onConfirmed,
}: BookingModalProps) {
  const todayIso = useMemo(() => getTodayIso(), []);
  const quickDates = useMemo(() => getQuickDatePresets(), []);

  const [travelDate, setTravelDate] = useState(defaultDate);
  const [checkOutDate, setCheckOutDate] = useState(() => addDaysIso(defaultDate, 2));
  const [passengers, setPassengers] = useState(defaultPassengers);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [occupiedSeats, setOccupiedSeats] = useState<string[]>([]);
  const [loadingSeats, setLoadingSeats] = useState(false);
  const [passengerNames, setPassengerNames] = useState<string[]>([user.name]);
  const [boardingPoint, setBoardingPoint] = useState('');
  const [droppingPoint, setDroppingPoint] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Manual From / To location state (editable for any custom route)
  const [originText, setOriginText] = useState('');
  const [destinationText, setDestinationText] = useState('');
  const [showOperatorPicker, setShowOperatorPicker] = useState(false);

  const boardingOptions = useMemo(
    () => (route ? getBoardingOptions(originText || route.origin, route.category) : []),
    [route, originText]
  );
  const droppingOptions = useMemo(
    () => (route ? getBoardingOptions(destinationText || route.destination, route.category) : []),
    [route, destinationText]
  );

  const lastInitKeyRef = useRef('');

  useEffect(() => {
    if (!open) {
      lastInitKeyRef.current = '';
      return;
    }
    const initKey = `${route?.id ?? ''}|${hotel?.id ?? ''}`;
    if (lastInitKeyRef.current === initKey) return;
    lastInitKeyRef.current = initKey;

    const safeDate = defaultDate >= todayIso ? defaultDate : todayIso;
    const startOrigin = (initialOrigin?.trim() || route?.origin || '').trim();
    const startDest = (initialDestination?.trim() || route?.destination || '').trim();
    setTravelDate(safeDate);
    setCheckOutDate(addDaysIso(safeDate, 2));
    setPassengers(Math.max(1, Math.min(50, defaultPassengers)));
    setSelectedSeats([]);
    setPassengerNames([user.name]);
    setOriginText(startOrigin);
    setDestinationText(startDest);
    const matchesCatalogOrigin =
      route && startOrigin.toLowerCase() === route.origin.toLowerCase();
    const matchesCatalogDest =
      route && startDest.toLowerCase() === route.destination.toLowerCase();
    setBoardingPoint(
      route
        ? matchesCatalogOrigin
          ? route.stops[0] || getBoardingOptions(startOrigin, route.category)[0] || startOrigin
          : getBoardingOptions(startOrigin, route.category)[0] || ''
        : ''
    );
    setDroppingPoint(
      route
        ? matchesCatalogDest
          ? route.stops[route.stops.length - 1] ||
            getBoardingOptions(startDest, route.category)[0] ||
            startDest
          : getBoardingOptions(startDest, route.category)[0] || ''
        : ''
    );
    setShowOperatorPicker(false);
    setError(null);
  }, [open, defaultDate, defaultPassengers, user.name, route, hotel?.id, initialOrigin, initialDestination, todayIso]);

  useEffect(() => {
    setPassengerNames((prev) => {
      const next = [...prev];
      while (next.length < passengers) {
        next.push('');
      }
      return next.slice(0, passengers);
    });
    setSelectedSeats((prev) => prev.slice(0, passengers));
  }, [passengers]);

  useEffect(() => {
    if (!open || !route) return;
    let active = true;
    setLoadingSeats(true);
    api
      .getOccupiedSeats(route.id, travelDate)
      .then((seats) => {
        if (!active) return;
        setOccupiedSeats(seats);
        setSelectedSeats((prev) => prev.filter((s) => !seats.includes(s)));
      })
      .catch(() => {
        if (!active) return;
        setOccupiedSeats(route.baseOccupied);
      })
      .finally(() => {
        if (active) setLoadingSeats(false);
      });
    return () => {
      active = false;
    };
  }, [open, route, travelDate]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const hotelNights = useMemo(() => {
    if (!hotel) return 1;
    const startMs = new Date(`${travelDate}T00:00:00`).getTime();
    const endMs = new Date(`${checkOutDate}T00:00:00`).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return 0;
    return Math.min(30, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)));
  }, [hotel, travelDate, checkOutDate]);

  const replacementRoutes = useMemo(() => {
    if (!route) return [];
    const from = originText.trim().toLowerCase();
    const to = destinationText.trim().toLowerCase();
    const sameCategory = allRoutes.filter((r) => r.category === route.category);
    const exact = sameCategory.filter(
      (r) =>
        (!from || r.origin.toLowerCase().includes(from)) &&
        (!to || r.destination.toLowerCase().includes(to))
    );
    if (exact.length > 0) return exact.slice(0, 6);
    const partial = sameCategory.filter(
      (r) =>
        (from && r.origin.toLowerCase().includes(from)) ||
        (to && r.destination.toLowerCase().includes(to))
    );
    return partial.length > 0 ? partial.slice(0, 6) : sameCategory.slice(0, 6);
  }, [allRoutes, route, originText, destinationText]);

  const hasExactReplacement = useMemo(() => {
    if (!route) return false;
    const from = originText.trim().toLowerCase();
    const to = destinationText.trim().toLowerCase();
    return allRoutes.some(
      (r) =>
        r.category === route.category &&
        (!from || r.origin.toLowerCase().includes(from)) &&
        (!to || r.destination.toLowerCase().includes(to))
    );
  }, [allRoutes, route, originText, destinationText]);

  const isCustomRoute = Boolean(
    route &&
      originText.trim() &&
      destinationText.trim() &&
      (originText.trim().toLowerCase() !== route.origin.toLowerCase() ||
        destinationText.trim().toLowerCase() !== route.destination.toLowerCase())
  );

  const roomsNeeded = Math.ceil(passengers / 2);

  const estimatedTotal = useMemo(() => {
    if (hotel) {
      return hotel.pricePerNight * Math.max(1, hotelNights) * roomsNeeded;
    }
    if (route) {
      return route.price * passengers;
    }
    return 0;
  }, [hotel, route, hotelNights, roomsNeeded, passengers]);

  if (!open || (!route && !hotel)) return null;

  function applyDate(nextDate: string) {
    setTravelDate(nextDate);
    onDateChange?.(nextDate);
    if (hotel && checkOutDate <= nextDate) {
      setCheckOutDate(addDaysIso(nextDate, 1));
    }
  }

  function toggleSeat(seatId: string) {
    if (occupiedSeats.includes(seatId)) return;
    setError(null);
    setSelectedSeats((prev) => {
      if (prev.includes(seatId)) {
        return prev.filter((s) => s !== seatId);
      }
      if (prev.length >= passengers) {
        return [...prev.slice(1), seatId];
      }
      return [...prev, seatId];
    });
  }

  async function handleConfirm(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanedNames = passengerNames.map((n, idx) => {
      const trimmed = n.trim();
      if (idx === 0) return trimmed;
      return trimmed || `${hotel ? 'Guest' : 'Traveler'} ${idx + 1}`;
    });
    if (!cleanedNames[0] || cleanedNames[0].length < 2) {
      setError(`Please enter the full name for the primary ${hotel ? 'guest' : 'traveler'}.`);
      return;
    }

    const cleanedOrigin = originText.trim();
    const cleanedDestination = destinationText.trim();
    if (route) {
      if (cleanedOrigin.length < 2 || cleanedDestination.length < 2) {
        setError('Please enter both your departure (From) and destination (To) locations.');
        return;
      }
      if (cleanedOrigin.toLowerCase() === cleanedDestination.toLowerCase()) {
        setError('Departure (From) and destination (To) locations must be different.');
        return;
      }
    }

    if (route) {
      const maxOpen = Math.max(0, 50 - occupiedSeats.length);
      if (passengers > maxOpen) {
        setError(
          `Only ${maxOpen} seat${maxOpen === 1 ? '' : 's'} are currently open on this trip. Please lower the traveler count or switch operator/date.`
        );
        return;
      }
      if (selectedSeats.length !== passengers) {
        setError(`Please select ${passengers} seat${passengers > 1 ? 's' : ''} on the blueprint (or tap Auto-pick).`);
        return;
      }
    }

    if (hotel && hotelNights <= 0) {
      setError('Check-out date must be after the check-in date.');
      return;
    }

    setSubmitting(true);
    try {
      const booking = await api.createBooking({
        category: hotel ? 'hotel' : route!.category,
        itemId: hotel ? hotel.id : route!.id,
        travelDate,
        checkOutDate: hotel ? checkOutDate : undefined,
        passengers,
        seats: route ? selectedSeats : undefined,
        passengerNames: cleanedNames,
        origin: route ? cleanedOrigin : undefined,
        destination: route ? cleanedDestination : undefined,
        boardingPoint: route ? boardingPoint.trim() : undefined,
        droppingPoint: route ? droppingPoint.trim() : undefined,
      });
      onConfirmed(booking);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete booking.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/50 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${
          route ? 'max-w-5xl' : 'max-w-2xl'
        } bg-white rounded-2xl border border-[#E2E8F0] shadow-[0_24px_60px_-16px_rgba(15,23,42,0.28)] overflow-hidden my-6 animate-modal-in`}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E2E8F0] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id="booking-modal-title" className="text-xl font-bold text-[#0F172A] tracking-tight truncate">
              {hotel ? hotel.name : `${route!.operator} · ${route!.code}`}
            </h2>
            <p className="text-sm text-[#64748B] mt-0.5 truncate">
              {hotel
                ? `${hotel.area} · ${hotel.tier}`
                : `${originText.trim() || route!.origin} → ${destinationText.trim() || route!.destination} · ${route!.departureTime} – ${route!.arrivalTime} (${route!.duration})`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="max-h-[82vh] overflow-y-auto">
          <div className={route ? 'grid grid-cols-1 lg:grid-cols-[316px_1fr] items-stretch' : ''}>
            {/* Left Side: Short Seat Blueprint for comfortable seat choice */}
            {route ? (
              <aside className="p-5 lg:p-6 bg-[#F8FAFC]/70 border-b lg:border-b-0 lg:border-r border-[#E2E8F0]">
                <SeatBlueprint
                  category={route.category}
                  passengers={passengers}
                  selectedSeats={selectedSeats}
                  occupiedSeats={occupiedSeats}
                  loading={loadingSeats}
                  onToggleSeat={toggleSeat}
                  onSelectSeats={(next) => {
                    setError(null);
                    setSelectedSeats(next);
                  }}
                />
              </aside>
            ) : null}

            {/* Right Side: Booking Details, Dates, Boarding/Dropping, Travelers & Summary */}
            <div className="p-6 space-y-6 min-w-0">
              {/* Always-visible Manual From → To Selector */}
              {route ? (
                <div className="p-4 rounded-xl bg-[#EFF6FF]/65 border border-[#BFDBFE] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#1E3A8A]">
                      Where are you travelling? (Edit manually)
                    </p>
                    {onChangeRoute && allRoutes.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setShowOperatorPicker((prev) => !prev)}
                        className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                      >
                        {showOperatorPicker ? 'Hide operators' : 'Switch operator / timing'}
                      </button>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-11 gap-2 items-end">
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-medium text-[#475569] mb-1">
                        From (Manual or pick city)
                      </label>
                      <LocationPicker
                        value={originText}
                        onChange={(val) => {
                          setOriginText(val);
                          setError(null);
                          onLocationsChange?.(val, destinationText);
                        }}
                        category={route.category}
                        ariaLabel="Departure location"
                        placeholder="Type any departure city or place"
                        inputClassName="w-full h-10 pl-9 pr-7 rounded-xl bg-white border border-[#CBD5E1] text-sm font-medium text-[#0F172A] focus:border-[#2563EB] outline-none"
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-center">
                      <button
                        type="button"
                        onClick={() => {
                          const prevFrom = originText;
                          const prevTo = destinationText;
                          setOriginText(prevTo);
                          setDestinationText(prevFrom);
                          setBoardingPoint(droppingPoint);
                          setDroppingPoint(boardingPoint);
                          onLocationsChange?.(prevTo, prevFrom);
                        }}
                        aria-label="Swap departure and destination"
                        className="h-10 w-full sm:w-10 rounded-xl bg-white border border-[#CBD5E1] text-[#2563EB] hover:bg-[#F8FAFC] flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-medium text-[#475569] mb-1">
                        To (Manual or pick city)
                      </label>
                      <LocationPicker
                        value={destinationText}
                        onChange={(val) => {
                          setDestinationText(val);
                          setError(null);
                          onLocationsChange?.(originText, val);
                        }}
                        category={route.category}
                        ariaLabel="Destination location"
                        placeholder="Type any destination city or place"
                        inputClassName="w-full h-10 pl-9 pr-7 rounded-xl bg-white border border-[#CBD5E1] text-sm font-medium text-[#0F172A] focus:border-[#2563EB] outline-none"
                      />
                    </div>
                  </div>

                  {isCustomRoute ? (
                    <p className="text-[11px] font-medium text-[#1E40AF]">
                      Custom route selected: <span className="font-bold">{originText.trim()}</span> → <span className="font-bold">{destinationText.trim()}</span> on {route.operator} ({route.code}).
                    </p>
                  ) : null}

                  {showOperatorPicker && onChangeRoute && replacementRoutes.length > 0 ? (
                    <div className="space-y-1.5 pt-2 border-t border-[#BFDBFE]/70">
                      <p className="text-[11px] font-medium text-[#475569]">
                        {hasExactReplacement
                          ? `Matching ${route.category} options (${replacementRoutes.length}):`
                          : `Choose any ${route.category} operator/timing:`}
                      </p>
                      <div className="grid grid-cols-1 gap-1.5 max-h-40 overflow-y-auto">
                        {replacementRoutes.map((opt) => {
                          const isCurrent = opt.id === route.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                onChangeRoute(opt);
                                setShowOperatorPicker(false);
                              }}
                              className={`w-full px-3 py-2 rounded-lg text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer border ${
                                isCurrent
                                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                                  : 'bg-white text-[#0F172A] border-[#E2E8F0] hover:border-[#2563EB]'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="font-semibold truncate">
                                  {opt.origin} → {opt.destination} · {opt.operator} ({opt.code})
                                </p>
                                <p
                                  className={`text-[11px] ${
                                    isCurrent ? 'text-blue-100' : 'text-[#64748B]'
                                  }`}
                                >
                                  {opt.departureTime} – {opt.arrivalTime} · {opt.duration}
                                </p>
                              </div>
                              <span className="font-bold tabular-nums shrink-0">
                                ₹{opt.price.toLocaleString('en-IN')}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

          {/* Date & Passenger Row */}
          <div className="space-y-3">
            <div className={`grid grid-cols-1 ${hotel ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-4`}>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">
                  {hotel ? 'Check-in Date' : 'Travel Date'}
                </label>
                <div className="relative">
                  <Calendar
                    className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="date"
                    value={travelDate}
                    min={todayIso}
                    onChange={(e) => applyDate(e.target.value)}
                    required
                    className="w-full h-11 pl-9 pr-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-medium text-[#0F172A] tabular-nums focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 outline-none"
                  />
                </div>
                <p className="text-[11px] text-[#64748B] mt-1">
                  Booking for <span className="font-semibold text-[#334155]">{formatReadableDate(travelDate)}</span>
                </p>
              </div>

              {hotel ? (
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1.5">
                    Check-out Date
                  </label>
                  <div className="relative">
                    <Calendar
                      className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="date"
                      value={checkOutDate}
                      min={addDaysIso(travelDate, 1)}
                      onChange={(e) => setCheckOutDate(e.target.value)}
                      required
                      className="w-full h-11 pl-9 pr-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-medium text-[#0F172A] tabular-nums focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 outline-none"
                    />
                  </div>
                </div>
              ) : null}

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">
                  {hotel ? 'Guests' : 'Travelers'}
                </label>
                <div className="relative">
                  <Users
                    className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <select
                    value={passengers}
                    onChange={(e) => setPassengers(Number(e.target.value))}
                    className="w-full h-11 pl-9 pr-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-medium text-[#0F172A] tabular-nums focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 outline-none"
                  >
                    {Array.from({ length: 50 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n} {hotel ? (n === 1 ? 'Guest' : 'Guests') : n === 1 ? 'Traveler' : 'Travelers'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Quick Date Selection Buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-[#64748B] mr-1">Quick dates:</span>
              {quickDates.map((preset) => {
                const active = travelDate === preset.iso;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyDate(preset.iso)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2563EB] text-white'
                        : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editable Boarding / Departure & Dropping / Arrival Points (with real suggestions) */}
          {route ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">
                  {route.category === 'flight'
                    ? 'Departure Airport / Terminal'
                    : route.category === 'train'
                      ? 'Boarding Station'
                      : 'Boarding / Pickup Point'}
                </label>
                <div className="relative">
                  <MapPin
                    className="w-4 h-4 text-[#2563EB] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    list="boarding-suggestions"
                    value={boardingPoint}
                    onChange={(e) => setBoardingPoint(e.target.value)}
                    placeholder="Type pickup point or pick from list"
                    maxLength={80}
                    className="w-full h-11 pl-9 pr-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-medium text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 outline-none"
                  />
                  <datalist id="boarding-suggestions">
                    {Array.from(
                      new Set(
                        [
                          originText.trim().toLowerCase() === route.origin.toLowerCase()
                            ? route.stops[0]
                            : '',
                          ...boardingOptions,
                        ].filter(Boolean)
                      )
                    ).map((pt) => (
                      <option key={pt} value={pt} />
                    ))}
                  </datalist>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1.5">
                  {route.category === 'flight'
                    ? 'Arrival Airport / Terminal'
                    : route.category === 'train'
                      ? 'Dropping Station'
                      : 'Dropping / Arrival Point'}
                </label>
                <div className="relative">
                  <MapPin
                    className="w-4 h-4 text-[#059669] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    list="dropping-suggestions"
                    value={droppingPoint}
                    onChange={(e) => setDroppingPoint(e.target.value)}
                    placeholder="Type drop-off point or pick from list"
                    maxLength={80}
                    className="w-full h-11 pl-9 pr-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-medium text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 outline-none"
                  />
                  <datalist id="dropping-suggestions">
                    {Array.from(
                      new Set(
                        [
                          destinationText.trim().toLowerCase() === route.destination.toLowerCase()
                            ? route.stops[route.stops.length - 1]
                            : '',
                          ...droppingOptions,
                        ].filter(Boolean)
                      )
                    ).map((pt) => (
                      <option key={pt} value={pt} />
                    ))}
                  </datalist>
                </div>
              </div>
            </div>
          ) : null}

          {/* Passenger / Guest Names */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <p className="text-sm font-semibold text-[#0F172A]">
                {hotel ? 'Primary & Guest Details' : 'Traveler Details'}
              </p>
              {passengers > 1 ? (
                <span className="text-[11px] text-[#64748B]">
                  Primary name required · additional names optional for groups
                </span>
              ) : null}
            </div>
            <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 ${passengers > 6 ? 'max-h-56 overflow-y-auto pr-1' : ''}`}>
              {passengerNames.map((val, idx) => (
                <div key={idx}>
                  <label className="block text-xs text-[#64748B] mb-1">
                    {hotel
                      ? idx === 0
                        ? 'Primary Guest Full Name'
                        : `Guest ${idx + 1} Full Name (optional)`
                      : idx === 0
                        ? 'Lead Traveler Full Name'
                        : `Traveler ${idx + 1} Full Name (optional)`}
                  </label>
                  <input
                    type="text"
                    value={val}
                    onChange={(e) => {
                      const next = [...passengerNames];
                      next[idx] = e.target.value;
                      setPassengerNames(next);
                    }}
                    placeholder={idx === 0 ? 'Full name as on ID' : `${hotel ? 'Guest' : 'Traveler'} ${idx + 1}`}
                    maxLength={80}
                    required={idx === 0}
                    className="w-full h-10 px-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 outline-none"
                  />
                </div>
              ))}
            </div>
            <p className="text-xs text-[#64748B] mt-3 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#059669]" aria-hidden="true" />
              Instant confirmation will be saved and sent to <span className="font-medium text-[#0F172A]">{user.email}</span>
            </p>
          </div>

          {error ? (
            <p role="alert" className="text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          ) : null}

          {/* Summary & Submit */}
          <div className="pt-4 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#64748B]">
                {hotel
                  ? `${Math.max(1, hotelNights)} night${hotelNights === 1 ? '' : 's'} × ${roomsNeeded} room${roomsNeeded === 1 ? '' : 's'}`
                  : `${passengers} × ₹${route!.price.toLocaleString('en-IN')}`}
              </p>
              <p className="text-2xl font-bold text-[#0F172A] tabular-nums">
                ₹{estimatedTotal.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] text-sm font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                {submitting ? 'Confirming...' : 'Confirm Booking'}
              </button>
              </div>
            </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
