import { HOTELS_CATALOG, ROUTES_CATALOG } from './data/catalog';
import type {
  BookingRecord,
  EmailNotification,
  HotelOption,
  RouteOption,
  ServiceCategory,
  User,
} from './types';

// Keep session token strictly in memory (never localStorage / sessionStorage)
let memorySessionToken: string | null = null;

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'TravelGo');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (memorySessionToken) {
    headers.set('Authorization', `Bearer ${memorySessionToken}`);
  }

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: 'same-origin',
  });

  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || 'Request failed. Please try again.');
  }
  return data;
}

export const api = {
  async getSession(): Promise<User | null> {
    try {
      const res = await apiRequest<{ user: User | null; token: string | null }>('/api/auth/me');
      memorySessionToken = res.token ?? null;
      return res.user ?? null;
    } catch {
      memorySessionToken = null;
      return null;
    }
  },

  async register(name: string, email: string, password: string): Promise<User> {
    const res = await apiRequest<{ user: User; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    memorySessionToken = res.token;
    return res.user;
  },

  async login(email: string, password: string): Promise<User> {
    const res = await apiRequest<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    memorySessionToken = res.token;
    return res.user;
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await apiRequest<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  async logout(): Promise<void> {
    try {
      await apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    } finally {
      memorySessionToken = null;
    }
  },

  async getRoutes(): Promise<RouteOption[]> {
    return ROUTES_CATALOG;
  },

  async getHotels(): Promise<HotelOption[]> {
    return HOTELS_CATALOG;
  },

  async getOccupiedSeats(routeId: string, date: string): Promise<string[]> {
    const params = new URLSearchParams({ routeId, date });
    const res = await apiRequest<{ occupiedSeats: string[] }>(`/api/seats?${params.toString()}`);
    return Array.isArray(res.occupiedSeats) ? res.occupiedSeats : [];
  },

  async getBookings(): Promise<BookingRecord[]> {
    const res = await apiRequest<{ bookings: BookingRecord[] }>('/api/bookings');
    return Array.isArray(res.bookings) ? res.bookings : [];
  },

  async createBooking(payload: {
    category: ServiceCategory;
    itemId: string;
    travelDate: string;
    checkOutDate?: string;
    passengers: number;
    seats?: string[];
    passengerNames: string[];
    origin?: string;
    destination?: string;
    boardingPoint?: string;
    droppingPoint?: string;
  }): Promise<BookingRecord> {
    const res = await apiRequest<{ booking: BookingRecord }>('/api/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.booking;
  },

  async cancelBooking(booking: BookingRecord): Promise<BookingRecord> {
    const res = await apiRequest<{ booking: BookingRecord }>(
      `/api/bookings/${encodeURIComponent(booking.id)}/cancel`,
      { method: 'POST' }
    );
    return res.booking;
  },

  async getNotifications(): Promise<EmailNotification[]> {
    const res = await this.getNotificationsFeed();
    return res.notifications;
  },

  async getNotificationsFeed(): Promise<{
    notifications: EmailNotification[];
    unreadCount: number;
    smtpConfigured: boolean;
  }> {
    const res = await apiRequest<{
      notifications: EmailNotification[];
      unreadCount?: number;
      smtpConfigured?: boolean;
    }>('/api/notifications');
    const notifications = Array.isArray(res.notifications) ? res.notifications : [];
    return {
      notifications,
      unreadCount:
        typeof res.unreadCount === 'number'
          ? res.unreadCount
          : notifications.filter((n) => !n.isRead).length,
      smtpConfigured: Boolean(res.smtpConfigured),
    };
  },

  async markNotificationRead(id: string): Promise<void> {
    await apiRequest<{ ok: boolean }>(
      `/api/notifications/${encodeURIComponent(id)}/read`,
      { method: 'POST' }
    );
  },

  async markAllNotificationsRead(): Promise<void> {
    await apiRequest<{ ok: boolean }>('/api/notifications/read-all', { method: 'POST' });
  },
};
