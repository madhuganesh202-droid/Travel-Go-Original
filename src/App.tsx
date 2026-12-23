import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  Bus,
  Calendar,
  CheckCircle2,
  Hotel,
  Info,
  MailCheck,
  Map as MapIcon,
  Plane,
  Radio,
  Search,
  ShieldCheck,
  TrainFront,
  Users,
  X,
} from 'lucide-react';
import { api } from './api';
import { AuthModal } from './components/AuthModal';
import { BookingModal } from './components/BookingModal';
import { BookingsView } from './components/BookingsView';
import { FlightBackground3D } from './components/FlightBackground3D';
import { Header } from './components/Header';
import { HotelCard } from './components/HotelCard';
import { LocationPicker } from './components/LocationPicker';
import { MapExplorer } from './components/MapExplorer';
import { RouteCard } from './components/RouteCard';
import { TrackingModal } from './components/TrackingModal';
import {
  addDaysIso,
  formatReadableDate,
  getQuickDatePresets,
  getTodayIso,
} from './utils/dates';
import type {
  BookingRecord,
  EmailNotification,
  HotelOption,
  HotelTierFilter,
  RouteOption,
  ServiceCategory,
  ToastMessage,
  User,
  ViewTab,
} from './types';

const TODAY_ISO = getTodayIso();
const DEFAULT_TRAVEL_DATE = addDaysIso(TODAY_ISO, 2);
const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() ?? '';

export default function App() {
  const quickDates = useMemo(() => getQuickDatePresets(), []);
  const [activeTab, setActiveTab] = useState<ViewTab>('home');
  const [searchCategory, setSearchCategory] = useState<ServiceCategory>('bus');
  const [fromCity, setFromCity] = useState('Hyderabad');
  const [toCity, setToCity] = useState('Bengaluru');
  const [travelDate, setTravelDate] = useState(DEFAULT_TRAVEL_DATE);
  const [passengers, setPassengers] = useState(1);

  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [hotels, setHotels] = useState<HotelOption[]>([]);
  const [hotelTier, setHotelTier] = useState<HotelTierFilter>('All');
  const [homeCityFilter, setHomeCityFilter] = useState<string>('All');
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [notifications, setNotifications] = useState<EmailNotification[]>([]);
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [bookingsSection, setBookingsSection] = useState<'trips' | 'emails'>('trips');
  const [loadingBookings, setLoadingBookings] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authContext, setAuthContext] = useState<string | undefined>(undefined);

  const [selectedRoute, setSelectedRoute] = useState<RouteOption | null>(null);
  const [selectedHotel, setSelectedHotel] = useState<HotelOption | null>(null);
  const [pendingRoute, setPendingRoute] = useState<RouteOption | null>(null);
  const [pendingHotel, setPendingHotel] = useState<HotelOption | null>(null);
  const [trackingRoute, setTrackingRoute] = useState<RouteOption | null>(null);
  const [mapFocusHotel, setMapFocusHotel] = useState<HotelOption | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((tone: ToastMessage['tone'], title: string, description?: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, tone, title, description }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError(null);
    try {
      const [routeData, hotelData] = await Promise.all([api.getRoutes(), api.getHotels()]);
      setRoutes(routeData);
      setHotels(hotelData);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to load travel options.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const loadUserData = useCallback(async () => {
    setLoadingBookings(true);
    try {
      const [bookingData, notificationFeed] = await Promise.all([
        api.getBookings(),
        api.getNotificationsFeed(),
      ]);
      setBookings(bookingData);
      setNotifications(notificationFeed.notifications);
      setSmtpConfigured(notificationFeed.smtpConfigured);
    } catch (err) {
      pushToast('error', 'Could not load bookings', err instanceof Error ? err.message : undefined);
    } finally {
      setLoadingBookings(false);
    }
  }, [pushToast]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    let active = true;
    api
      .getSession()
      .then(async (sessionUser) => {
        if (!active) return;
        if (sessionUser) {
          setUser(sessionUser);
          await loadUserData();
        } else {
          setUser(null);
          setBookings([]);
          setNotifications([]);
          setSmtpConfigured(false);
          setBookingsSection('trips');
        }
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
      });
    return () => {
      active = false;
    };
  }, [loadUserData]);

  function openAuth(mode: 'login' | 'register' = 'login', message?: string) {
    setAuthMode(mode);
    setAuthContext(message);
    setAuthModalOpen(true);
  }

  async function handleAuthSuccess(authenticatedUser: User, isNewAccount: boolean) {
    setUser(authenticatedUser);
    setAuthModalOpen(false);
    setAuthContext(undefined);

    pushToast(
      'success',
      isNewAccount ? 'Account created' : 'Signed in',
      `Welcome, ${authenticatedUser.name} (${authenticatedUser.email})`
    );
    await loadUserData();

    if (pendingRoute) {
      setSelectedRoute(pendingRoute);
      setPendingRoute(null);
    } else if (pendingHotel) {
      setSelectedHotel(pendingHotel);
      setPendingHotel(null);
    }
  }

  async function handleLogout() {
    await api.logout();
    setUser(null);
    setBookings([]);
    setNotifications([]);
    setSmtpConfigured(false);
    setBookingsSection('trips');
    if (activeTab === 'bookings') {
      setActiveTab('home');
    }
    pushToast('info', 'Signed out', 'Your session has ended.');
  }

  function handleMarkNotificationRead(id: string) {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    api.markNotificationRead(id).catch(() => {
      // Keep UI responsive; server state refreshes on next load.
    });
  }

  function handleMarkAllNotificationsRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    api.markAllNotificationsRead().catch(() => {
      // Keep UI responsive; server state refreshes on next load.
    });
  }

  function handleOpenInbox() {
    setBookingsSection('emails');
    setActiveTab('bookings');
  }

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    if (searchCategory === 'bus') setActiveTab('buses');
    else if (searchCategory === 'train') setActiveTab('trains');
    else if (searchCategory === 'flight') setActiveTab('flights');
    else setActiveTab('hotels');
  }

  function handleSelectRoute(route: RouteOption) {
    if (!user) {
      setPendingRoute(route);
      openAuth('login', 'Sign in with your email to reserve seats and receive your PNR.');
      return;
    }
    setSelectedHotel(null);
    setSelectedRoute(route);
  }

  function handleSelectHotel(hotel: HotelOption) {
    if (!user) {
      setPendingHotel(hotel);
      openAuth('login', 'Sign in with your email to confirm your stay.');
      return;
    }
    setSelectedRoute(null);
    setSelectedHotel(hotel);
  }

  function handleViewHotelOnMap(hotel: HotelOption) {
    setMapFocusHotel(hotel);
    setActiveTab('map');
  }

  async function handleBookingConfirmed(booking: BookingRecord) {
    setSelectedRoute(null);
    setSelectedHotel(null);
    await loadUserData();
    pushToast(
      'success',
      `Booking confirmed (${booking.pnr})`,
      smtpConfigured
        ? `Confirmation sent to ${booking.contactEmail} and saved in your inbox.`
        : `Confirmation saved in your Mail Inbox for ${booking.contactEmail}.`
    );
    setBookingsSection('trips');
    setActiveTab('bookings');
  }

  async function handleCancelBooking(bookingId: string) {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) return;
    try {
      const updated = await api.cancelBooking(target);
      await loadUserData();
      pushToast(
        'info',
        `Booking cancelled (${updated.pnr})`,
        smtpConfigured
          ? `Cancellation alert sent to ${updated.contactEmail} and saved in your inbox.`
          : `Cancellation alert saved in your Mail Inbox for ${updated.contactEmail}.`
      );
    } catch (err) {
      pushToast('error', 'Cancellation failed', err instanceof Error ? err.message : undefined);
    }
  }

  function handleTrackBooking(booking: BookingRecord) {
    const matched = routes.find((r) => r.id === booking.itemId);
    if (matched) {
      setTrackingRoute(matched);
    } else {
      pushToast('info', 'Tracking unavailable', 'Live location is only available for active transit routes.');
    }
  }

  const confirmedCount = useMemo(
    () => bookings.filter((b) => b.status === 'confirmed').length,
    [bookings]
  );

  const hotelCities = useMemo(
    () => ['All', ...Array.from(new Set(hotels.map((h) => h.city))).sort()],
    [hotels]
  );

  const filteredHotels = useMemo(() => {
    const q = activeTab === 'hotels' ? toCity.trim().toLowerCase() : '';
    return hotels.filter((h) => {
      const tierOk = hotelTier === 'All' || h.tier === hotelTier;
      const homeCityOk =
        activeTab !== 'home' || homeCityFilter === 'All' || h.city === homeCityFilter;
      const cityOk =
        !q ||
        h.city.toLowerCase().includes(q) ||
        h.area.toLowerCase().includes(q) ||
        h.name.toLowerCase().includes(q);
      return tierOk && homeCityOk && cityOk;
    });
  }, [hotels, hotelTier, activeTab, toCity, homeCityFilter]);

  const activeRoutes = useMemo(() => {
    const cat: 'bus' | 'train' | 'flight' | null =
      activeTab === 'buses'
        ? 'bus'
        : activeTab === 'trains'
          ? 'train'
          : activeTab === 'flights'
            ? 'flight'
            : null;
    if (!cat) return [];
    const exact = routes.filter(
      (r) =>
        r.category === cat &&
        (!fromCity.trim() || r.origin.toLowerCase().includes(fromCity.trim().toLowerCase())) &&
        (!toCity.trim() || r.destination.toLowerCase().includes(toCity.trim().toLowerCase()))
    );
    return exact.length > 0 ? exact : routes.filter((r) => r.category === cat);
  }, [routes, activeTab, fromCity, toCity]);

  const hasExactRouteMatch = useMemo(() => {
    const cat: 'bus' | 'train' | 'flight' | null =
      activeTab === 'buses'
        ? 'bus'
        : activeTab === 'trains'
          ? 'train'
          : activeTab === 'flights'
            ? 'flight'
            : null;
    if (!cat) return true;
    return routes.some(
      (r) =>
        r.category === cat &&
        (!fromCity.trim() || r.origin.toLowerCase().includes(fromCity.trim().toLowerCase())) &&
        (!toCity.trim() || r.destination.toLowerCase().includes(toCity.trim().toLowerCase()))
    );
  }, [routes, activeTab, fromCity, toCity]);

  const searchTabs: Array<{ id: ServiceCategory; label: string; icon: typeof Bus }> = [
    { id: 'bus', label: 'Buses', icon: Bus },
    { id: 'train', label: 'Trains', icon: TrainFront },
    { id: 'flight', label: 'Flights', icon: Plane },
    { id: 'hotel', label: 'Hotels', icon: Hotel },
  ];

  const activeSearchIndex = Math.max(
    0,
    searchTabs.findIndex((t) => t.id === searchCategory)
  );

  const appShell = (
    <div className="relative min-h-screen flex flex-col text-[#0F172A]">
      <FlightBackground3D />
      <div className="relative z-10 min-h-screen flex flex-col">
      {mapsQuotaExceeded ? (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      ) : null}

      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        user={user}
        bookingCount={confirmedCount}
        notifications={notifications}
        onMarkNotificationRead={handleMarkNotificationRead}
        onMarkAllRead={handleMarkAllNotificationsRead}
        onOpenInbox={handleOpenInbox}
        onOpenAuth={openAuth}
        onLogout={handleLogout}
      />

      <main className="flex-1">
        <div key={activeTab} className="animate-view-in">
        {activeTab === 'home' ? (
          <div className="pb-20">
            {/* Hero & Search */}
            <section className="relative pt-14 pb-16 sm:pt-20 sm:pb-20 overflow-x-clip">
              <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center">
                <h1 className="text-3xl sm:text-5xl font-bold text-[#0F172A] tracking-tight leading-[1.12] [text-wrap:balance] max-w-3xl mx-auto">
                  Book Buses, Trains, Flights &amp; Hotels in One Place
                </h1>
                <p className="mt-4 text-base sm:text-lg text-[#1E3A5F] max-w-2xl mx-auto leading-relaxed">
                  Compare routes, pick your exact seats, track journeys in real time, and receive instant email confirmations on every booking.
                </p>
              </div>

              <div className="relative z-20 max-w-5xl mx-auto px-4 sm:px-6 mt-10">
                <div className="bg-white/94 rounded-2xl border border-white/90 shadow-[0_18px_45px_-16px_rgba(30,64,175,0.22)]">
                  {/* Sliding transport category tabs */}
                  <div className="p-2 border-b border-[#E2E8F0] bg-[#EFF6FF]/75 rounded-t-2xl">
                    <div
                      role="tablist"
                      aria-label="Transport options"
                      className="relative grid grid-cols-4 items-center"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 left-0 w-1/4 rounded-xl bg-white border border-[#DBEAFE] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none"
                        style={{ transform: `translateX(${activeSearchIndex * 100}%)` }}
                      />
                      {searchTabs.map((tab) => {
                        const Icon = tab.icon;
                        const isActive = searchCategory === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => setSearchCategory(tab.id)}
                            className={`relative z-10 flex items-center justify-center gap-2 px-2 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
                              isActive
                                ? 'text-[#2563EB]'
                                : 'text-[#475569] hover:text-[#0F172A]'
                            }`}
                          >
                            <Icon
                              className={`w-4 h-4 shrink-0 ${isActive ? 'animate-icon-pop' : ''}`}
                              aria-hidden="true"
                            />
                            <span>{tab.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Animated Search Form */}
                  <form onSubmit={handleSearchSubmit} className="p-4 sm:p-6">
                    <div
                      key={searchCategory}
                      className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end animate-transport-in"
                    >
                      {searchCategory !== 'hotel' ? (
                        <div className="md:col-span-3">
                          <label className="block text-xs font-medium text-[#64748B] mb-1.5">
                            From
                          </label>
                          <LocationPicker
                            value={fromCity}
                            onChange={setFromCity}
                            category={searchCategory}
                            ariaLabel="From city or terminal"
                            placeholder="Departure city or code"
                          />
                        </div>
                      ) : null}

                      <div className={searchCategory === 'hotel' ? 'md:col-span-6' : 'md:col-span-3'}>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="block text-xs font-medium text-[#64748B]">
                            {searchCategory === 'hotel' ? 'Destination / Area' : 'To'}
                          </label>
                          {searchCategory !== 'hotel' ? (
                            <button
                              type="button"
                              onClick={() => {
                                const prev = fromCity;
                                setFromCity(toCity);
                                setToCity(prev);
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
                            >
                              <ArrowLeftRight className="w-3 h-3" aria-hidden="true" />
                              Swap
                            </button>
                          ) : null}
                        </div>
                        <LocationPicker
                          value={toCity}
                          onChange={setToCity}
                          category={searchCategory}
                          ariaLabel="Destination city or terminal"
                          placeholder="Destination city or code"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-[#64748B] mb-1.5">
                          {searchCategory === 'hotel' ? 'Check-in' : 'Travel Date'}
                        </label>
                        <div className="relative">
                          <Calendar
                            className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                          />
                          <input
                            type="date"
                            value={travelDate}
                            min={TODAY_ISO}
                            onChange={(e) => setTravelDate(e.target.value)}
                            className="w-full h-11 pl-9 pr-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-medium text-[#0F172A] tabular-nums focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 outline-none transition-colors"
                          />
                        </div>
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-[#64748B] mb-1.5">
                          {searchCategory === 'hotel' ? 'Guests' : 'Passengers'}
                        </label>
                        <div className="relative">
                          <Users
                            className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                          />
                          <select
                            value={passengers}
                            onChange={(e) => setPassengers(Number(e.target.value))}
                            className="w-full h-11 pl-9 pr-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-medium text-[#0F172A] tabular-nums focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 outline-none transition-colors"
                          >
                            {Array.from({ length: 50 }, (_, i) => i + 1).map((n) => (
                              <option key={n} value={n}>
                                {n} {searchCategory === 'hotel' ? (n === 1 ? 'Guest' : 'Guests') : n === 1 ? 'Traveler' : 'Travelers'}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="md:col-span-2">
                        <button
                          type="submit"
                          className="w-full h-11 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Search className="w-4 h-4" aria-hidden="true" />
                          Search
                        </button>
                      </div>
                    </div>

                    {/* Quick Date Presets */}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="text-[#64748B] font-medium mr-1">
                        {searchCategory === 'hotel' ? 'Check-in date:' : 'Set date:'}
                      </span>
                      {quickDates.map((preset) => {
                        const isActive = travelDate === preset.iso;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => setTravelDate(preset.iso)}
                            className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-[#2563EB] text-white'
                                : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                      <span className="ml-1 text-[#64748B] tabular-nums">
                        · Selected: <strong className="font-semibold text-[#0F172A]">{formatReadableDate(travelDate)}</strong>
                      </span>
                    </div>

                    <div className="mt-4 pt-4 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-3 text-xs text-[#64748B]">
                      <div className="flex flex-wrap items-center gap-4">
                        <span className="flex items-center gap-1.5">
                          <MailCheck className="w-3.5 h-3.5 text-[#059669]" aria-hidden="true" />
                          Instant email confirmation
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Radio className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                          Live GPS bus &amp; train tracking
                        </span>
                        <span className="flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#475569]" aria-hidden="true" />
                          One-click cancellation alerts
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (routes[0]) setTrackingRoute(routes[0]);
                        }}
                        className="text-[#2563EB] font-medium hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        Track active trip
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </section>

            {/* Explore Stays */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-5">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
                    Explore Stays
                  </h2>
                  <p className="text-sm text-[#1E3A5F] mt-1">
                    Curated luxury retreats and smart budget stays across Bengaluru, Hyderabad, Goa, Mumbai &amp; Jaipur.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/95 border border-white/80 shadow-xs">
                    {(['All', 'Luxury', 'Budget'] as const).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setHotelTier(tier)}
                        className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                          hotelTier === tier
                            ? 'bg-[#EFF6FF] text-[#2563EB]'
                            : 'text-[#475569] hover:text-[#0F172A]'
                        }`}
                      >
                        {tier}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('map')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/95 hover:bg-white border border-white/80 shadow-xs text-sm font-semibold text-[#2563EB] cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <MapIcon className="w-4 h-4" aria-hidden="true" />
                    Explore on Map
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('hotels')}
                    className="hidden sm:inline-flex items-center gap-1 text-sm font-semibold text-[#1E3A8A] hover:text-[#0F172A] cursor-pointer whitespace-nowrap"
                  >
                    View all
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {hotelCities.length > 2 ? (
                <div className="flex flex-wrap items-center gap-1.5 mb-6">
                  {hotelCities.map((city) => (
                    <button
                      key={city}
                      type="button"
                      onClick={() => setHomeCityFilter(city)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        homeCityFilter === city
                          ? 'bg-[#2563EB] text-white shadow-xs'
                          : 'bg-white/85 text-[#1E3A5F] hover:bg-white'
                      }`}
                    >
                      {city}
                    </button>
                  ))}
                </div>
              ) : null}

              {loadingCatalog ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className="h-80 rounded-2xl bg-white border border-[#E2E8F0] animate-pulse"
                    />
                  ))}
                </div>
              ) : catalogError ? (
                <div className="bg-white rounded-2xl border border-[#FECACA] p-8 text-center">
                  <p className="text-sm font-medium text-[#B91C1C]">{catalogError}</p>
                  <button
                    type="button"
                    onClick={loadCatalog}
                    className="mt-4 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredHotels.map((hotel) => (
                    <HotelCard
                      key={hotel.id}
                      hotel={hotel}
                      onBook={handleSelectHotel}
                      onViewOnMap={handleViewHotelOnMap}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : activeTab === 'hotels' ? (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
                  Hotels &amp; Stays
                </h1>
                <p className="text-sm text-[#1E3A5F] mt-1">
                  Showing stays matching {toCity.trim() ? `"${toCity.trim()}"` : 'all cities'}.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={toCity}
                  onChange={(e) => setToCity(e.target.value)}
                  placeholder="Filter by city or hotel..."
                  className="h-10 px-3.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 outline-none"
                />
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-[#E2E8F0]">
                  {(['All', 'Luxury', 'Budget'] as const).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setHotelTier(tier)}
                      className={`px-3.5 py-1.5 text-sm font-medium rounded-lg cursor-pointer transition-colors ${
                        hotelTier === tier
                          ? 'bg-[#EFF6FF] text-[#2563EB]'
                          : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {tier}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredHotels.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center">
                <p className="text-base font-semibold text-[#0F172A]">No hotels match your filter</p>
                <button
                  type="button"
                  onClick={() => {
                    setToCity('');
                    setHotelTier('All');
                  }}
                  className="mt-4 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold cursor-pointer"
                >
                  Show all hotels
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredHotels.map((hotel) => (
                  <HotelCard
                    key={hotel.id}
                    hotel={hotel}
                    onBook={handleSelectHotel}
                    onViewOnMap={handleViewHotelOnMap}
                  />
                ))}
              </div>
            )}
          </section>
        ) : activeTab === 'map' ? (
          <MapExplorer
            hotels={hotels}
            routes={routes}
            apiKeyAvailable={Boolean(MAPS_API_KEY)}
            initialFocusHotel={mapFocusHotel}
            onClearInitialFocus={() => setMapFocusHotel(null)}
            onBookHotel={handleSelectHotel}
          />
        ) : activeTab === 'bookings' ? (
          <BookingsView
            user={user}
            bookings={bookings}
            notifications={notifications}
            smtpConfigured={smtpConfigured}
            initialSection={bookingsSection}
            onSectionChange={setBookingsSection}
            loading={loadingBookings}
            onOpenAuth={openAuth}
            onCancelBooking={handleCancelBooking}
            onTrackBooking={handleTrackBooking}
            onMarkNotificationRead={handleMarkNotificationRead}
            onMarkAllRead={handleMarkAllNotificationsRead}
            onExplore={() => setActiveTab('home')}
          />
        ) : (
          <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <div className="mb-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight capitalize">
                    {activeTab}
                  </h1>
                  <p className="text-sm text-[#1E3A5F] mt-1">
                    {hasExactRouteMatch
                      ? `Routes from ${fromCity || 'Any'} to ${toCity || 'Any'} · ${formatReadableDate(travelDate)}`
                      : `Custom trip: ${fromCity || 'Any'} → ${toCity || 'Any'} · Pick any ${activeTab} service below to book your exact locations for ${formatReadableDate(travelDate)}.`}
                  </p>
                </div>
              </div>

              {/* Unified Change Locations & Date Toolbar */}
              <div className="bg-white/95 rounded-2xl border border-[#E2E8F0] shadow-[0_10px_28px_-14px_rgba(30,64,175,0.18)] p-4 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-4">
                    <label className="block text-xs font-medium text-[#64748B] mb-1.5">
                      From location
                    </label>
                    <LocationPicker
                      value={fromCity}
                      onChange={setFromCity}
                      category={
                        activeTab === 'buses'
                          ? 'bus'
                          : activeTab === 'trains'
                            ? 'train'
                            : 'flight'
                      }
                      ariaLabel="Change origin location"
                      placeholder="Departure city or code"
                      inputClassName="w-full h-10 pl-9 pr-7 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-medium text-[#0F172A] focus:bg-white focus:border-[#2563EB] outline-none"
                    />
                  </div>

                  <div className="md:col-span-1 flex md:justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        const prev = fromCity;
                        setFromCity(toCity);
                        setToCity(prev);
                      }}
                      aria-label="Swap origin and destination"
                      className="h-10 w-full md:w-10 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB] hover:bg-[#DBEAFE] flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors"
                    >
                      <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                      <span className="md:hidden">Swap locations</span>
                    </button>
                  </div>

                  <div className="md:col-span-4">
                    <label className="block text-xs font-medium text-[#64748B] mb-1.5">
                      To location
                    </label>
                    <LocationPicker
                      value={toCity}
                      onChange={setToCity}
                      category={
                        activeTab === 'buses'
                          ? 'bus'
                          : activeTab === 'trains'
                            ? 'train'
                            : 'flight'
                      }
                      ariaLabel="Change destination location"
                      placeholder="Destination city or code"
                      inputClassName="w-full h-10 pl-9 pr-7 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-medium text-[#0F172A] focus:bg-white focus:border-[#2563EB] outline-none"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-xs font-medium text-[#64748B] mb-1.5">
                      Journey date
                    </label>
                    <div className="relative">
                      <Calendar
                        className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="date"
                        value={travelDate}
                        min={TODAY_ISO}
                        onChange={(e) => setTravelDate(e.target.value)}
                        className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-medium text-[#0F172A] tabular-nums focus:bg-white focus:border-[#2563EB] outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[#64748B] font-medium mr-1">Book for:</span>
                    {quickDates.map((preset) => {
                      const isActive = travelDate === preset.iso;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setTravelDate(preset.iso)}
                          className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#2563EB] text-white'
                              : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                  {(fromCity || toCity) ? (
                    <button
                      type="button"
                      onClick={() => {
                        setFromCity('');
                        setToCity('');
                      }}
                      className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                    >
                      Show all routes
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            {!loadingCatalog &&
            !hasExactRouteMatch &&
            fromCity.trim() &&
            toCity.trim() &&
            fromCity.trim().toLowerCase() !== toCity.trim().toLowerCase() &&
            activeRoutes.length > 0 ? (
              <div className="mb-4 p-4 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#1E3A8A]">
                    Book your manual route: {fromCity.trim()} → {toCity.trim()}
                  </p>
                  <p className="text-xs text-[#334155] mt-0.5">
                    No preset schedule matched that exact pair. Select any operator below or start booking now with your chosen locations.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectRoute(activeRoutes[0])}
                  className="px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  Book {fromCity.trim()} → {toCity.trim()}
                </button>
              </div>
            ) : null}

            {loadingCatalog ? (
              <div className="space-y-4">
                {[1, 2, 3].map((idx) => (
                  <div key={idx} className="h-32 rounded-2xl bg-white border border-[#E2E8F0] animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {activeRoutes.map((route) => (
                  <RouteCard
                    key={route.id}
                    route={route}
                    onSelect={handleSelectRoute}
                    onTrack={(r) => setTrackingRoute(r)}
                  />
                ))}
              </div>
            )}
          </section>
        )}
        </div>
      </main>

      <footer className="border-t border-white/70 bg-white/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
          <p className="font-medium text-[#475569]">
            TravelGo — Buses, Trains, Flights &amp; Hotels
          </p>
          <div className="flex flex-wrap items-center gap-5">
            {(['buses', 'trains', 'flights', 'hotels', 'map', 'bookings'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className="hover:text-[#0F172A] cursor-pointer capitalize"
              >
                {tab === 'bookings' ? 'My Bookings' : tab}
              </button>
            ))}
          </div>
        </div>
      </footer>

      {/* Email-only Auth Modal */}
      <AuthModal
        open={authModalOpen}
        initialMode={authMode}
        contextMessage={authContext}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthContext(undefined);
          setPendingRoute(null);
          setPendingHotel(null);
        }}
        onSuccess={handleAuthSuccess}
      />

      {/* Booking Modal */}
      {user ? (
        <BookingModal
          open={Boolean(selectedRoute || selectedHotel)}
          route={selectedRoute}
          hotel={selectedHotel}
          allRoutes={routes}
          initialOrigin={
            selectedRoute && !hasExactRouteMatch && fromCity.trim() ? fromCity.trim() : undefined
          }
          initialDestination={
            selectedRoute && !hasExactRouteMatch && toCity.trim() ? toCity.trim() : undefined
          }
          defaultDate={travelDate}
          defaultPassengers={passengers}
          user={user}
          onChangeRoute={(nextRoute) => {
            setSelectedRoute(nextRoute);
          }}
          onLocationsChange={(nextOrigin, nextDest) => {
            setFromCity(nextOrigin);
            setToCity(nextDest);
          }}
          onDateChange={setTravelDate}
          onClose={() => {
            setSelectedRoute(null);
            setSelectedHotel(null);
          }}
          onConfirmed={handleBookingConfirmed}
        />
      ) : null}

      {/* Live Tracking Modal */}
      <TrackingModal
        open={Boolean(trackingRoute)}
        route={trackingRoute}
        apiKeyAvailable={Boolean(MAPS_API_KEY)}
        onClose={() => setTrackingRoute(null)}
      />

      {/* Toasts */}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2.5 w-full max-w-sm pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto bg-white rounded-xl border border-[#E2E8F0] shadow-[0_12px_32px_-8px_rgba(15,23,42,0.18)] p-3.5 flex items-start gap-3 animate-toast-in"
          >
            {toast.tone === 'error' ? (
              <AlertCircle className="w-4.5 h-4.5 shrink-0 mt-0.5 text-[#DC2626]" aria-hidden="true" />
            ) : toast.tone === 'info' ? (
              <Info className="w-4.5 h-4.5 shrink-0 mt-0.5 text-[#2563EB]" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4.5 h-4.5 shrink-0 mt-0.5 text-[#059669]" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#0F172A]">{toast.title}</p>
              {toast.description ? (
                <p className="text-xs text-[#64748B] mt-0.5">{toast.description}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              aria-label="Dismiss notification"
              className="text-[#94A3B8] hover:text-[#475569] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
      </div>
    </div>
  );

  if (!MAPS_API_KEY) {
    return appShell;
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      libraries={['marker', 'routes']}
      language="en"
      region="IN"
    >
      {appShell}
    </APIProvider>
  );
}
