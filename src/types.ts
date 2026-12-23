export type ServiceCategory = 'bus' | 'train' | 'flight' | 'hotel';
export type ViewTab = 'home' | 'buses' | 'trains' | 'flights' | 'hotels' | 'map' | 'bookings';
export type HotelTierFilter = 'All' | 'Luxury' | 'Budget';

export interface LatLngCoords {
  lat: number;
  lng: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  createdAt: string;
}

export interface RouteOption {
  id: string;
  category: 'bus' | 'train' | 'flight';
  operator: string;
  code: string;
  serviceClass: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  price: number;
  rating: number;
  seatsTotal: number;
  baseOccupied: string[];
  amenities: string[];
  stops: string[];
  status: string;
  delayMinutes: number;
  progressPercent: number;
  currentLocation: string;
  nextStop: string;
  etaMinutes: number;
}

export interface HotelOption {
  id: string;
  name: string;
  area: string;
  city: string;
  tier: 'Luxury' | 'Budget';
  rating: number;
  pricePerNight: number;
  description: string;
  imageUrl: string;
  amenities: string[];
  roomsAvailable: number;
  lat: number;
  lng: number;
}

export interface BookingRecord {
  id: string;
  pnr: string;
  userId: string;
  category: ServiceCategory;
  itemId: string;
  title: string;
  subtitle: string;
  origin: string;
  destination: string;
  travelDate: string;
  checkOutDate: string | null;
  passengers: number;
  seats: string[];
  passengerNames: string[];
  contactEmail: string;
  totalAmount: number;
  status: 'confirmed' | 'cancelled';
  createdAt: string;
  cancelledAt: string | null;
}

export interface EmailNotification {
  id: string;
  bookingId: string | null;
  recipientEmail: string;
  subject: string;
  body: string;
  type: 'booking_confirmation' | 'cancellation_alert' | 'account_welcome';
  isRead: boolean;
  deliveryStatus: 'sent' | 'inbox' | 'failed';
  deliveryNote: string | null;
  createdAt: string;
}

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
