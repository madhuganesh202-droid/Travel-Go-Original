import { useEffect, useState } from 'react';
import {
  Bus,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  Hotel,
  Info,
  Mail,
  Plane,
  Radio,
  Ticket,
  TrainFront,
  XCircle,
} from 'lucide-react';
import type { BookingRecord, EmailNotification, User } from '../types';

interface BookingsViewProps {
  user: User | null;
  bookings: BookingRecord[];
  notifications: EmailNotification[];
  smtpConfigured: boolean;
  initialSection?: 'trips' | 'emails';
  onSectionChange?: (section: 'trips' | 'emails') => void;
  loading: boolean;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onCancelBooking: (bookingId: string) => Promise<void>;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllRead: () => void;
  onTrackBooking: (booking: BookingRecord) => void;
  onExplore: () => void;
}

function getCategoryIcon(category: BookingRecord['category']) {
  switch (category) {
    case 'bus':
      return Bus;
    case 'train':
      return TrainFront;
    case 'flight':
      return Plane;
    case 'hotel':
      return Hotel;
  }
}

export function BookingsView({
  user,
  bookings,
  notifications,
  smtpConfigured,
  initialSection = 'trips',
  onSectionChange,
  loading,
  onOpenAuth,
  onCancelBooking,
  onMarkNotificationRead,
  onMarkAllRead,
  onTrackBooking,
  onExplore,
}: BookingsViewProps) {
  const [section, setSection] = useState<'trips' | 'emails'>(initialSection);
  const [filter, setFilter] = useState<'all' | 'confirmed' | 'cancelled'>('all');
  const [mailFilter, setMailFilter] = useState<'all' | 'booking_confirmation' | 'cancellation_alert' | 'unread'>('all');
  const [expandedMailId, setExpandedMailId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  if (!user) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10">
          <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mx-auto mb-4">
            <Mail className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            Sign in with your email to view bookings
          </h1>
          <p className="text-sm text-[#64748B] mt-2 max-w-md mx-auto">
            Your confirmed tickets, hotel stays, seat assignments, and mail alerts are linked privately to your TravelGo account.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Sign in with Email
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-5 py-2.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-sm font-semibold cursor-pointer transition-colors"
            >
              Create account
            </button>
          </div>
        </div>
      </section>
    );
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const filteredBookings = bookings.filter((b) =>
    filter === 'all' ? true : b.status === filter
  );
  const filteredNotifications = notifications.filter((note) => {
    if (mailFilter === 'all') return true;
    if (mailFilter === 'unread') return !note.isRead;
    return note.type === mailFilter;
  });

  function switchSection(next: 'trips' | 'emails') {
    setSection(next);
    onSectionChange?.(next);
  }

  async function handleConfirmCancel(bookingId: string) {
    setCancellingId(bookingId);
    try {
      await onCancelBooking(bookingId);
      setConfirmCancelId(null);
    } finally {
      setCancellingId(null);
    }
  }

  function handleToggleMail(note: EmailNotification) {
    setExpandedMailId((prev) => (prev === note.id ? null : note.id));
    if (!note.isRead) {
      onMarkNotificationRead(note.id);
    }
  }

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
            {section === 'trips' ? 'My Bookings' : 'Mail Inbox & Alerts'}
          </h1>
          <p className="text-sm text-[#1E3A5F] mt-1">
            Signed in as <span className="font-semibold text-[#0F172A]">{user.email}</span>
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => switchSection('trips')}
            className={`px-4 py-1.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              section === 'trips'
                ? 'bg-[#EFF6FF] text-[#2563EB]'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Bookings ({bookings.length})
          </button>
          <button
            type="button"
            onClick={() => switchSection('emails')}
            className={`px-4 py-1.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              section === 'emails'
                ? 'bg-[#EFF6FF] text-[#2563EB]'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Mail Inbox ({notifications.length}
            {unreadCount > 0 ? ` · ${unreadCount} new` : ''})
          </button>
        </div>
      </div>

      {section === 'trips' ? (
        <>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-[#E2E8F0] w-fit mb-6">
            {(['all', 'confirmed', 'cancelled'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setFilter(status)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg capitalize cursor-pointer transition-colors ${
                  filter === status
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center text-sm text-[#64748B]">
              Loading your bookings...
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center">
              <Ticket className="w-8 h-8 text-[#94A3B8] mx-auto mb-3" aria-hidden="true" />
              <p className="text-base font-semibold text-[#0F172A]">No bookings found</p>
              <p className="text-sm text-[#64748B] mt-1">
                {filter === 'all'
                  ? 'Book a bus, train, flight, or hotel to see it saved here.'
                  : `You have no ${filter} bookings right now.`}
              </p>
              <button
                type="button"
                onClick={onExplore}
                className="mt-5 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                Explore Travel Options
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredBookings.map((booking) => {
                const Icon = getCategoryIcon(booking.category);
                const isConfirmed = booking.status === 'confirmed';
                return (
                  <article
                    key={booking.id}
                    className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] mb-1">
                            <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                              {booking.pnr}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                isConfirmed ? 'text-[#059669]' : 'text-[#DC2626]'
                              }`}
                            >
                              {isConfirmed ? (
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              {isConfirmed ? 'Confirmed' : 'Cancelled'}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-[#0F172A]">{booking.title}</h3>
                          <p className="text-sm text-[#475569] mt-0.5">{booking.subtitle}</p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B] mt-2">
                            <span className="tabular-nums">
                              {booking.category === 'hotel'
                                ? `${booking.travelDate} → ${booking.checkOutDate}`
                                : booking.travelDate}
                            </span>
                            {booking.seats.length > 0 ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">
                                  Seats: {booking.seats.join(', ')}
                                </span>
                              </>
                            ) : null}
                            <span aria-hidden="true">·</span>
                            <span>{booking.passengerNames.join(', ')}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex md:flex-col items-center md:items-end justify-between gap-3 pt-4 md:pt-0 border-t md:border-t-0 border-[#F1F5F9] shrink-0">
                        <p className="text-xl font-bold text-[#0F172A] tabular-nums">
                          ₹{booking.totalAmount.toLocaleString('en-IN')}
                        </p>

                        {isConfirmed ? (
                          <div className="flex items-center gap-2">
                            {booking.category !== 'hotel' ? (
                              <button
                                type="button"
                                onClick={() => onTrackBooking(booking)}
                                className="px-3 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded-lg cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                              >
                                <Radio className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                                Track
                              </button>
                            ) : null}

                            {confirmCancelId === booking.id ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={cancellingId === booking.id}
                                  onClick={() => handleConfirmCancel(booking.id)}
                                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-lg cursor-pointer disabled:opacity-60"
                                >
                                  {cancellingId === booking.id ? 'Cancelling...' : 'Confirm Cancel'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelId(null)}
                                  className="px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                                >
                                  Keep
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(booking.id)}
                                className="px-3 py-1.5 text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] border border-[#FECACA] rounded-lg cursor-pointer transition-colors"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          {!smtpConfigured ? (
            <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl px-4 py-3 text-xs text-[#1E3A8A] flex items-start gap-2.5">
              <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">
                Every booking confirmation and cancellation alert is saved privately here in your TravelGo Mail Inbox for <span className="font-semibold">{user.email}</span>. To also deliver copies to external email providers, add your SMTP settings in the server environment.
              </p>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white border border-[#E2E8F0]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'booking_confirmation', label: 'Bookings' },
                  { id: 'cancellation_alert', label: 'Cancellations' },
                  { id: 'unread', label: `Unread (${unreadCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMailFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    mailFilter === tab.id
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-semibold text-[#1D4ED8] cursor-pointer transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Mark all read
              </button>
            ) : null}
          </div>

          {filteredNotifications.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center text-sm text-[#64748B]">
              {mailFilter === 'unread'
                ? 'All caught up — no unread mail notifications.'
                : 'No email notifications in this view yet.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredNotifications.map((note) => {
                const isExpanded = expandedMailId === note.id;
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
                const statusText =
                  note.deliveryStatus === 'sent'
                    ? 'Sent to your email'
                    : note.deliveryStatus === 'failed'
                      ? 'Saved in inbox'
                      : 'In your TravelGo inbox';

                return (
                  <article
                    key={note.id}
                    className={`rounded-2xl border transition-colors overflow-hidden ${
                      note.isRead
                        ? 'bg-white border-[#E2E8F0]'
                        : 'bg-[#F8FBFF] border-[#93C5FD]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleMail(note)}
                      aria-expanded={isExpanded}
                      className="w-full px-5 py-4 text-left flex items-start gap-3.5 cursor-pointer hover:bg-[#F8FAFC]/80 transition-colors"
                    >
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${iconClass}`}
                      >
                        <Icon className="w-4.5 h-4.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3
                            className={`text-sm ${
                              note.isRead ? 'font-semibold text-[#0F172A]' : 'font-bold text-[#0F172A]'
                            }`}
                          >
                            {note.subject}
                          </h3>
                          <span className="text-xs text-[#64748B] tabular-nums shrink-0">
                            {new Date(note.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] mt-1">
                          To: {note.recipientEmail} · {statusText}
                          {!note.isRead ? ' · Unread' : ''}
                        </p>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-[#64748B] shrink-0 mt-1 transition-transform ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {isExpanded ? (
                      <div className="px-5 pb-5 pt-1 border-t border-[#F1F5F9]">
                        <p className="text-[11px] text-[#64748B] mb-2">
                          From: TravelGo Notifications &lt;no-reply&gt; · To: {note.recipientEmail}
                        </p>
                        <pre className="text-xs text-[#334155] whitespace-pre-wrap font-sans leading-relaxed bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4">
                          {note.body}
                        </pre>
                        {note.deliveryNote ? (
                          <p className="text-[11px] text-[#64748B] mt-2">
                            {note.deliveryNote}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
