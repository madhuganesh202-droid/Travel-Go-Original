import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  LogOut,
  Mail,
  Menu,
  Plane,
  Ticket,
  X,
  XCircle,
} from 'lucide-react';
import type { EmailNotification, User, ViewTab } from '../types';

interface HeaderProps {
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  user: User | null;
  bookingCount: number;
  notifications: EmailNotification[];
  onMarkNotificationRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpenInbox: () => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onLogout: () => void;
}

const NAV_ITEMS: Array<{ id: ViewTab; label: string }> = [
  { id: 'buses', label: 'Buses' },
  { id: 'trains', label: 'Trains' },
  { id: 'flights', label: 'Flights' },
  { id: 'hotels', label: 'Hotels' },
  { id: 'map', label: 'Map' },
  { id: 'bookings', label: 'My Bookings' },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getDisplayName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return name.trim();
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

function formatShortTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function Header({
  activeTab,
  onSelectTab,
  user,
  bookingCount,
  notifications,
  onMarkNotificationRead,
  onMarkAllRead,
  onOpenInbox,
  onOpenAuth,
  onLogout,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const bellRef = useRef<HTMLDivElement | null>(null);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
      if (bellRef.current && !bellRef.current.contains(event.target as Node)) {
        setBellOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 border-b border-[#E2E8F0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={() => {
            onSelectTab('home');
            setMobileOpen(false);
          }}
          className="flex items-center gap-2.5 text-[#0F172A] hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg"
        >
          <span className="w-8 h-8 rounded-lg bg-[#2563EB] text-white flex items-center justify-center">
            <Plane className="w-4.5 h-4.5 text-white -rotate-45" strokeWidth={2.2} aria-hidden="true" />
          </span>
          <span className="text-[18px] font-bold tracking-tight font-[var(--font-display)]">
            TravelGo
          </span>
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const isBookings = item.id === 'bookings';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-2 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 rounded ${
                  isBookings
                    ? 'text-[#DC2626] hover:text-[#B91C1C] focus-visible:ring-[#DC2626]'
                    : isActive
                      ? 'text-[#2563EB] focus-visible:ring-[#2563EB]'
                      : 'text-[#334155] hover:text-[#0F172A] focus-visible:ring-[#2563EB]'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  {item.label}
                  {item.id === 'bookings' && user && bookingCount > 0 ? (
                    <span className="text-xs font-bold tabular-nums text-[#DC2626]">
                      ({bookingCount})
                    </span>
                  ) : null}
                </span>
                {isActive ? (
                  <span
                    className={`absolute inset-x-0 -bottom-[17px] h-0.5 ${
                      isBookings ? 'bg-[#DC2626]' : 'bg-[#2563EB]'
                    }`}
                  />
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Notification Bell (signed-in only) + Account */}
        <div className="flex items-center gap-2 shrink-0">
          {user ? (
            <>
              <div className="relative" ref={bellRef}>
                <button
                  type="button"
                  onClick={() => {
                    setBellOpen((prev) => !prev);
                    setMenuOpen(false);
                  }}
                  aria-expanded={bellOpen}
                  aria-label={`Email notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
                  className="relative w-10 h-10 rounded-xl bg-white border-2 border-[#CBD5E1] hover:border-[#2563EB] hover:bg-[#EFF6FF]/60 flex items-center justify-center text-[#0F172A] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  <Bell className="w-5 h-5" strokeWidth={2.6} aria-hidden="true" />
                  {unreadCount > 0 ? (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#2563EB] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  ) : null}
                </button>

                {bellOpen ? (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-[#E2E8F0] shadow-[0_18px_44px_-12px_rgba(15,23,42,0.18)] overflow-hidden animate-modal-in z-50">
                    <div className="px-4 py-3 border-b border-[#F1F5F9] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0F172A]">Mail Notifications</p>
                        <p className="text-[11px] text-[#64748B] truncate">{user.email}</p>
                      </div>
                      {unreadCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => onMarkAllRead()}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          Mark all read
                        </button>
                      ) : null}
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-[#F1F5F9]">
                      {notifications.length === 0 ? (
                        <div className="px-4 py-8 text-center text-xs text-[#64748B]">
                          Booking confirmations and cancellation alerts will appear here.
                        </div>
                      ) : (
                        notifications.slice(0, 6).map((note) => {
                          const Icon =
                            note.type === 'booking_confirmation'
                              ? CheckCircle2
                              : note.type === 'cancellation_alert'
                                ? XCircle
                                : Mail;
                          const iconClass =
                            note.type === 'booking_confirmation'
                              ? 'text-[#059669] bg-[#ECFDF5]'
                              : note.type === 'cancellation_alert'
                                ? 'text-[#DC2626] bg-[#FEF2F2]'
                                : 'text-[#2563EB] bg-[#EFF6FF]';
                          return (
                            <button
                              key={note.id}
                              type="button"
                              onClick={() => {
                                if (!note.isRead) onMarkNotificationRead(note.id);
                                setBellOpen(false);
                                onOpenInbox();
                              }}
                              className={`w-full px-4 py-3 text-left flex items-start gap-3 transition-colors cursor-pointer ${
                                note.isRead ? 'bg-white hover:bg-[#F8FAFC]' : 'bg-[#EFF6FF]/45 hover:bg-[#EFF6FF]/80'
                              }`}
                            >
                              <span
                                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${iconClass}`}
                              >
                                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex items-start justify-between gap-2">
                                  <span
                                    className={`text-xs leading-snug line-clamp-2 ${
                                      note.isRead
                                        ? 'font-medium text-[#334155]'
                                        : 'font-bold text-[#0F172A]'
                                    }`}
                                  >
                                    {note.subject}
                                  </span>
                                </span>
                                <span className="block text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                                  {formatShortTime(note.createdAt)} ·{' '}
                                  {note.deliveryStatus === 'sent'
                                    ? 'Sent to email'
                                    : 'TravelGo inbox'}
                                </span>
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>

                    <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#F1F5F9]">
                      <button
                        type="button"
                        onClick={() => {
                          setBellOpen(false);
                          onOpenInbox();
                        }}
                        className="w-full py-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                      >
                        Open full Mail Inbox ({notifications.length})
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen((prev) => !prev);
                    setBellOpen(false);
                  }}
                  aria-expanded={menuOpen}
                  className="flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  <span className="w-7 h-7 rounded-lg bg-[#EFF6FF] text-[#2563EB] text-xs font-bold flex items-center justify-center">
                    {getInitials(user.name)}
                  </span>
                  <span className="text-sm font-medium text-[#0F172A] hidden sm:inline">
                    {getDisplayName(user.name)}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#64748B] transition-transform ${
                      menuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {menuOpen ? (
                  <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl border border-[#E2E8F0] shadow-[0_12px_32px_-8px_rgba(15,23,42,0.14)] overflow-hidden animate-modal-in z-50">
                    <div className="px-4 py-3 border-b border-[#F1F5F9]">
                      <p className="text-sm font-semibold text-[#0F172A] truncate">{user.name}</p>
                      <p className="text-xs text-[#64748B] truncate mt-0.5 flex items-center gap-1.5">
                        <Mail className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{user.email}</span>
                      </p>
                    </div>
                    <div className="p-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTab('bookings');
                          setMenuOpen(false);
                        }}
                        className="w-full px-3 py-2 text-left text-sm text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A] rounded-lg flex items-center gap-2.5 cursor-pointer transition-colors"
                      >
                        <Ticket className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                        <span>My Bookings</span>
                        <span className="ml-auto text-xs tabular-nums text-[#64748B]">
                          {bookingCount}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onOpenInbox();
                          setMenuOpen(false);
                        }}
                        className="w-full px-3 py-2 text-left text-sm text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A] rounded-lg flex items-center gap-2.5 cursor-pointer transition-colors"
                      >
                        <Mail className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                        <span>Mail Inbox</span>
                        {unreadCount > 0 ? (
                          <span className="ml-auto text-xs font-semibold tabular-nums text-[#2563EB]">
                            {unreadCount} new
                          </span>
                        ) : null}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onLogout();
                        }}
                        className="w-full px-3 py-2 text-left text-sm text-[#DC2626] hover:bg-[#FEF2F2] rounded-lg flex items-center gap-2.5 cursor-pointer transition-colors"
                      >
                        <LogOut className="w-4 h-4" aria-hidden="true" />
                        <span>Sign out</span>
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
            >
              Sign in with Email
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div className="md:hidden border-t border-[#E2E8F0] bg-white px-4 py-3 flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const isBookings = item.id === 'bookings';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileOpen(false);
                }}
                className={`w-full px-3 py-2.5 text-left text-sm font-bold rounded-lg flex items-center justify-between cursor-pointer ${
                  isBookings
                    ? isActive
                      ? 'bg-[#FEF2F2] text-[#DC2626]'
                      : 'text-[#DC2626] hover:bg-[#FEF2F2]'
                    : isActive
                      ? 'bg-[#EFF6FF] text-[#2563EB]'
                      : 'text-[#334155] hover:bg-[#F8FAFC]'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'bookings' && user && bookingCount > 0 ? (
                  <span className="text-xs font-bold tabular-nums text-[#DC2626]">
                    {bookingCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </header>
  );
}
