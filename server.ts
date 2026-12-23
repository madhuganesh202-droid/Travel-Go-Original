import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { HOTELS_CATALOG, ROUTES_CATALOG } from './src/data/catalog.ts';
import type { ServiceCategory } from './src/types.ts';
import { deliverEmailNotification, isSmtpConfigured } from './server/email.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT ?? 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Trust reverse proxy headers so req.protocol / X-Forwarded-Host match HTTPS previews
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ---------------- Database Setup (Built-in node:sqlite) ----------------
const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}
const dbPath = path.join(dataDir, 'travelgo.sqlite');
const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id TEXT PRIMARY KEY,
    pnr TEXT NOT NULL UNIQUE,
    user_id TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('bus', 'train', 'flight', 'hotel')),
    item_id TEXT NOT NULL,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL,
    origin TEXT NOT NULL,
    destination TEXT NOT NULL,
    travel_date TEXT NOT NULL,
    check_out_date TEXT,
    passengers INTEGER NOT NULL,
    seats_json TEXT NOT NULL,
    passenger_names_json TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    total_amount INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('confirmed', 'cancelled')),
    created_at TEXT NOT NULL,
    cancelled_at TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS email_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    booking_id TEXT,
    recipient_email TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('booking_confirmation', 'cancellation_alert', 'account_welcome')),
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id);
  CREATE INDEX IF NOT EXISTS idx_bookings_route_date ON bookings(item_id, travel_date, status);
  CREATE INDEX IF NOT EXISTS idx_email_logs_user_id ON email_logs(user_id);
`);

// Safe additive migration for existing SQLite databases
const emailCols = new Set(
  (db.prepare('PRAGMA table_info(email_logs)').all() as Array<{ name: string }>).map((c) => c.name)
);
if (!emailCols.has('is_read')) {
  db.exec('ALTER TABLE email_logs ADD COLUMN is_read INTEGER NOT NULL DEFAULT 0;');
}
if (!emailCols.has('delivery_status')) {
  db.exec("ALTER TABLE email_logs ADD COLUMN delivery_status TEXT NOT NULL DEFAULT 'inbox';");
}
if (!emailCols.has('delivery_note')) {
  db.exec('ALTER TABLE email_logs ADD COLUMN delivery_note TEXT;');
}

function dispatchNotificationEmail(params: {
  logId: string;
  to: string;
  subject: string;
  body: string;
  type: 'booking_confirmation' | 'cancellation_alert' | 'account_welcome';
}): void {
  void deliverEmailNotification({
    to: params.to,
    subject: params.subject,
    body: params.body,
    type: params.type,
  }).then((result) => {
    try {
      db.prepare('UPDATE email_logs SET delivery_status = ?, delivery_note = ? WHERE id = ?').run(
        result.status,
        result.note,
        params.logId
      );
    } catch {
      // Non-fatal metadata update
    }
  });
}

// ---------------- Validation & Crypto Helpers ----------------
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const SEAT_REGEX = /^(?:[A-L][1-4]|M[12])$/;
const VALID_CATEGORIES = new Set<ServiceCategory>(['bus', 'train', 'flight', 'hotel']);
const SESSION_COOKIE_NAME = 'tg_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const MAX_NAME_LEN = 80;
const MAX_EMAIL_LEN = 254;
const MAX_PASSWORD_LEN = 128;

function generateId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(8).toString('hex')}`;
}

function generatePnr(category: ServiceCategory): string {
  const prefix =
    category === 'bus' ? 'TB' : category === 'train' ? 'TT' : category === 'flight' ? 'TF' : 'TH';
  return `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function verifyPassword(password: string, saltHex: string, storedHashHex: string): boolean {
  const computed = crypto.scryptSync(password, saltHex, 64);
  const stored = Buffer.from(storedHashHex, 'hex');
  if (computed.length !== stored.length) return false;
  return crypto.timingSafeEqual(computed, stored);
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.get('x-forwarded-proto');
  if (proto && proto.split(',')[0].trim().toLowerCase() === 'https') return true;
  return false;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${maxAgeSec}`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSec}`
    );
  }
}

function clearSessionCookie(req: Request, res: Response): void {
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`
    );
  }
}

// ---------------- Lightweight In-Memory Rate Limiter ----------------
const rateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60 * 1000;

function checkRateLimit(key: string, maxRequests: number): boolean {
  const now = Date.now();
  const prev = rateBuckets.get(key) ?? [];
  const active = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (active.length >= maxRequests) {
    rateBuckets.set(key, active);
    return false;
  }
  active.push(now);
  rateBuckets.set(key, active);
  if (rateBuckets.size > 5000) {
    for (const [k, list] of rateBuckets.entries()) {
      if (list.every((ts) => now - ts >= RATE_WINDOW_MS)) rateBuckets.delete(k);
    }
  }
  return true;
}

// ---------------- CSRF / Origin Guard for Cookie-Authenticated Mutations ----------------
function hasValidOriginOrCustomHeader(req: Request): boolean {
  const customHeader = req.get('x-requested-with');
  if (customHeader && customHeader === 'TravelGo') return true;
  const origin = req.get('origin');
  const host = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    return Boolean(host) && parsed.host === host;
  } catch {
    return false;
  }
}

// ---------------- Session Types & Auth Helper ----------------
interface DbUserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  password_salt: string;
  created_at: string;
}

interface SafeUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  createdAt: string;
}

interface AuthenticatedRequest extends Request {
  user?: SafeUser;
  rawToken?: string;
}

function toSafeUser(row: Pick<DbUserRow, 'id' | 'name' | 'email' | 'created_at'>): SafeUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    emailVerified: true,
    createdAt: row.created_at,
  };
}

function createSession(userId: string): string {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

  // Prune expired sessions occasionally
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now.toISOString());
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)'
  ).run(tokenHash, userId, now.toISOString(), expiresAt.toISOString());
  return rawToken;
}

function extractToken(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.get('authorization');
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer.length >= 20) return { token: bearer, viaCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken && cookieToken.length >= 20) {
    return { token: cookieToken, viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function getAuthenticatedSession(req: Request): { user: SafeUser; rawToken: string; viaCookie: boolean } | null {
  const { token, viaCookie } = extractToken(req);
  if (!token) return null;
  const tokenHash = hashToken(token);
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as (Pick<DbUserRow, 'id' | 'name' | 'email' | 'created_at'> & { expires_at: string }) | undefined;
  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }
  return { user: toSafeUser(row), rawToken: token, viaCookie };
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const session = getAuthenticatedSession(req);
  if (!session) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  const isMutation = req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE';
  if (isMutation && session.viaCookie && !hasValidOriginOrCustomHeader(req)) {
    res.status(403).json({ error: 'Blocked cross-site request.' });
    return;
  }
  req.user = session.user;
  req.rawToken = session.rawToken;
  next();
}

function mapBookingRow(row: Record<string, unknown>) {
  let seats: string[] = [];
  let passengerNames: string[] = [];
  try {
    const parsed = JSON.parse(String(row.seats_json ?? '[]'));
    if (Array.isArray(parsed)) seats = parsed.map(String);
  } catch {
    seats = [];
  }
  try {
    const parsed = JSON.parse(String(row.passenger_names_json ?? '[]'));
    if (Array.isArray(parsed)) passengerNames = parsed.map(String);
  } catch {
    passengerNames = [];
  }
  return {
    id: String(row.id),
    pnr: String(row.pnr),
    userId: String(row.user_id),
    category: String(row.category) as ServiceCategory,
    itemId: String(row.item_id),
    title: String(row.title),
    subtitle: String(row.subtitle),
    origin: String(row.origin),
    destination: String(row.destination),
    travelDate: String(row.travel_date),
    checkOutDate: row.check_out_date ? String(row.check_out_date) : null,
    passengers: Number(row.passengers),
    seats,
    passengerNames,
    contactEmail: String(row.contact_email),
    totalAmount: Number(row.total_amount),
    status: row.status === 'cancelled' ? 'cancelled' : 'confirmed',
    createdAt: String(row.created_at),
    cancelledAt: row.cancelled_at ? String(row.cancelled_at) : null,
  };
}

function getOccupiedSeatsForRouteDate(routeId: string, travelDate: string): string[] {
  const route = ROUTES_CATALOG.find((r) => r.id === routeId);
  const occupied = new Set<string>(route?.baseOccupied ?? []);
  if (!DATE_REGEX.test(travelDate)) return Array.from(occupied).sort();

  const rows = db
    .prepare(
      `SELECT seats_json FROM bookings
       WHERE item_id = ? AND travel_date = ? AND status = 'confirmed'`
    )
    .all(routeId, travelDate) as Array<{ seats_json: string }>;

  for (const row of rows) {
    try {
      const parsed = JSON.parse(row.seats_json);
      if (Array.isArray(parsed)) {
        for (const s of parsed) {
          if (typeof s === 'string' && SEAT_REGEX.test(s)) occupied.add(s);
        }
      }
    } catch {
      // Ignore malformed row
    }
  }
  return Array.from(occupied).sort();
}

// ---------------- API Routes ----------------
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, backend: 'travelgo-sqlite' });
});

app.get('/api/auth/me', (req, res) => {
  const session = getAuthenticatedSession(req);
  if (!session) {
    res.json({ user: null, token: null });
    return;
  }
  res.json({ user: session.user, token: session.rawToken });
});

app.post('/api/auth/register', (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`reg:${clientIp}`, 15)) {
    res.status(429).json({ error: 'Too many sign-up attempts. Please wait a minute and try again.' });
    return;
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, MAX_NAME_LEN) : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, MAX_EMAIL_LEN) : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    return;
  }
  if (!EMAIL_REGEX.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 6 || password.length > MAX_PASSWORD_LEN) {
    res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: string } | undefined;
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists. Please sign in instead.' });
    return;
  }

  const userId = generateId('usr');
  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, salt);
  const nowIso = new Date().toISOString();

  const welcomeLogId = generateId('log');
  const welcomeSubject = 'Welcome to TravelGo';
  const welcomeBody = `Hello ${name},\n\nYour TravelGo account (${email}) is ready. You can now book buses, trains, flights, and hotels, choose exact seats from the blueprint, and track every trip in My Bookings.`;

  db.exec('BEGIN IMMEDIATE;');
  try {
    db.prepare(
      'INSERT INTO users (id, name, email, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(userId, name, email, passwordHash, salt, nowIso);

    db.prepare(
      `INSERT INTO email_logs (id, user_id, booking_id, recipient_email, subject, body, type, is_read, delivery_status, delivery_note, created_at)
       VALUES (?, ?, NULL, ?, ?, ?, 'account_welcome', 0, 'inbox', ?, ?)`
    ).run(
      welcomeLogId,
      userId,
      email,
      welcomeSubject,
      welcomeBody,
      isSmtpConfigured() ? 'Sending to your email inbox...' : 'Saved privately in your TravelGo Mail Inbox.',
      nowIso
    );
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('UNIQUE')) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in instead.' });
      return;
    }
    res.status(500).json({ error: 'Could not create your account right now. Please try again.' });
    return;
  }

  dispatchNotificationEmail({
    logId: welcomeLogId,
    to: email,
    subject: welcomeSubject,
    body: welcomeBody,
    type: 'account_welcome',
  });

  const token = createSession(userId);
  setSessionCookie(req, res, token);
  res.status(201).json({
    user: toSafeUser({ id: userId, name, email, created_at: nowIso }),
    token,
  });
});

app.post('/api/auth/login', (req, res) => {
  const clientIp = req.ip || 'unknown';
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, MAX_EMAIL_LEN) : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!checkRateLimit(`login:${clientIp}`, 25) || (email && !checkRateLimit(`login_email:${email}`, 12))) {
    res.status(429).json({ error: 'Too many sign-in attempts. Please wait a minute and try again.' });
    return;
  }

  if (!EMAIL_REGEX.test(email) || !password || password.length > MAX_PASSWORD_LEN) {
    res.status(400).json({ error: 'Please enter a valid email address and password.' });
    return;
  }

  const userRow = db
    .prepare('SELECT id, name, email, password_hash, password_salt, created_at FROM users WHERE email = ?')
    .get(email) as DbUserRow | undefined;

  if (!userRow || !verifyPassword(password, userRow.password_salt, userRow.password_hash)) {
    res.status(401).json({ error: 'Invalid email address or password.' });
    return;
  }

  const token = createSession(userRow.id);
  setSessionCookie(req, res, token);
  res.json({
    user: toSafeUser(userRow),
    token,
  });
});

app.post('/api/auth/logout', (req, res) => {
  const { token, viaCookie } = extractToken(req);
  if (token && (!viaCookie || hasValidOriginOrCustomHeader(req))) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  if (!currentPassword || newPassword.length < 6 || newPassword.length > MAX_PASSWORD_LEN) {
    res.status(400).json({ error: 'Please enter your current password and a new password (at least 6 characters).' });
    return;
  }

  const userRow = db
    .prepare('SELECT id, password_hash, password_salt FROM users WHERE id = ?')
    .get(req.user!.id) as Pick<DbUserRow, 'id' | 'password_hash' | 'password_salt'> | undefined;

  if (!userRow || !verifyPassword(currentPassword, userRow.password_salt, userRow.password_hash)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  const nextSalt = crypto.randomBytes(16).toString('hex');
  const nextHash = hashPassword(newPassword, nextSalt);
  db.prepare('UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?').run(
    nextHash,
    nextSalt,
    req.user!.id
  );
  res.json({ ok: true });
});

app.get('/api/seats', (req, res) => {
  const routeId = typeof req.query.routeId === 'string' ? req.query.routeId.trim() : '';
  const date = typeof req.query.date === 'string' ? req.query.date.trim() : '';
  if (!routeId || !ROUTES_CATALOG.some((r) => r.id === routeId)) {
    res.status(400).json({ error: 'Route not found.' });
    return;
  }
  const occupied = getOccupiedSeatsForRouteDate(routeId, date);
  res.json({ occupiedSeats: occupied });
});

app.get('/api/bookings', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM bookings WHERE user_id = ? ORDER BY created_at DESC LIMIT 100')
    .all(req.user!.id) as Array<Record<string, unknown>>;
  res.json({ bookings: rows.map(mapBookingRow) });
});

app.post('/api/bookings', requireAuth, (req: AuthenticatedRequest, res) => {
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const category = typeof body.category === 'string' ? (body.category as ServiceCategory) : null;
  const itemId = typeof body.itemId === 'string' ? body.itemId.trim() : '';
  const travelDate = typeof body.travelDate === 'string' ? body.travelDate.trim() : '';
  const rawCheckOutDate = typeof body.checkOutDate === 'string' ? body.checkOutDate.trim() : '';
  const rawPassengers = Number(body.passengers);
  const rawSeats = Array.isArray(body.seats) ? body.seats : [];
  const rawNames = Array.isArray(body.passengerNames) ? body.passengerNames : [];
  const boardingPoint =
    typeof body.boardingPoint === 'string' ? body.boardingPoint.trim().slice(0, 80) : '';
  const droppingPoint =
    typeof body.droppingPoint === 'string' ? body.droppingPoint.trim().slice(0, 80) : '';
  const customOrigin =
    typeof body.origin === 'string'
      ? body.origin.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 80)
      : '';
  const customDestination =
    typeof body.destination === 'string'
      ? body.destination.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 80)
      : '';

  if (!category || !VALID_CATEGORIES.has(category)) {
    res.status(400).json({ error: 'Please select a valid travel category.' });
    return;
  }
  if (!DATE_REGEX.test(travelDate)) {
    res.status(400).json({ error: 'Please select a valid travel date.' });
    return;
  }
  if (!Number.isFinite(rawPassengers)) {
    res.status(400).json({ error: 'Please enter a valid number of travelers.' });
    return;
  }
  const passengers = Math.max(1, Math.min(50, Math.trunc(rawPassengers)));
  const passengerNames = rawNames
    .map((n) => (typeof n === 'string' ? n.trim().slice(0, MAX_NAME_LEN) : ''))
    .filter((n) => n.length >= 2)
    .slice(0, 50);

  if (passengerNames.length === 0) {
    res.status(400).json({ error: 'Please provide at least one traveler name.' });
    return;
  }

  const bookingId = generateId('bk');
  const pnr = generatePnr(category);
  const nowIso = new Date().toISOString();
  const user = req.user!;

  let title = '';
  let subtitle = '';
  let origin = '';
  let destination = '';
  let checkOutDate: string | null = null;
  let seats: string[] = [];
  let totalAmount = 0;

  db.exec('BEGIN IMMEDIATE;');
  try {
    if (category === 'hotel') {
      const hotel = HOTELS_CATALOG.find((h) => h.id === itemId);
      if (!hotel) {
        db.exec('ROLLBACK;');
        res.status(404).json({ error: 'Selected hotel was not found.' });
        return;
      }
      if (!DATE_REGEX.test(rawCheckOutDate) || rawCheckOutDate <= travelDate) {
        db.exec('ROLLBACK;');
        res.status(400).json({ error: 'Check-out date must be after the check-in date.' });
        return;
      }
      const startMs = new Date(`${travelDate}T00:00:00Z`).getTime();
      const endMs = new Date(`${rawCheckOutDate}T00:00:00Z`).getTime();
      const nights = Math.max(1, Math.min(30, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24))));
      const rooms = Math.ceil(passengers / 2);

      title = hotel.name.slice(0, 140);
      subtitle = `${hotel.area} · ${nights} night${nights > 1 ? 's' : ''}, ${rooms} room${rooms > 1 ? 's' : ''}`.slice(0, 180);
      origin = hotel.city.slice(0, 80);
      destination = hotel.area.slice(0, 80);
      checkOutDate = rawCheckOutDate;
      totalAmount = Math.round(hotel.pricePerNight * nights * rooms);
    } else {
      const route = ROUTES_CATALOG.find((r) => r.id === itemId && r.category === category);
      if (!route) {
        db.exec('ROLLBACK;');
        res.status(404).json({ error: 'Selected route was not found.' });
        return;
      }
      const resolvedOrigin = customOrigin || route.origin;
      const resolvedDestination = customDestination || route.destination;
      if (resolvedOrigin.toLowerCase() === resolvedDestination.toLowerCase()) {
        db.exec('ROLLBACK;');
        res.status(400).json({ error: 'Departure and destination locations must be different.' });
        return;
      }
      seats = Array.from(
        new Set(
          rawSeats
            .map((s) => (typeof s === 'string' ? s.trim().toUpperCase() : ''))
            .filter((s) => SEAT_REGEX.test(s))
        )
      );
      if (seats.length !== passengers) {
        db.exec('ROLLBACK;');
        res.status(400).json({
          error: `Please select exactly ${passengers} seat${passengers > 1 ? 's' : ''}.`,
        });
        return;
      }
      const occupied = getOccupiedSeatsForRouteDate(route.id, travelDate);
      const conflict = seats.filter((s) => occupied.includes(s));
      if (conflict.length > 0) {
        db.exec('ROLLBACK;');
        res.status(409).json({
          error: `Seat(s) ${conflict.join(', ')} are already booked. Please choose different seats.`,
        });
        return;
      }

      const cleanBoarding = boardingPoint.replace(/[\r\n\t]+/g, ' ').trim();
      const cleanDropping = droppingPoint.replace(/[\r\n\t]+/g, ' ').trim();
      const formatStop = (city: string, point: string) => {
        if (!point || point.toLowerCase() === city.toLowerCase()) return city.slice(0, 80);
        if (point.toLowerCase().includes(city.toLowerCase())) return point.slice(0, 80);
        return `${city} · ${point}`.slice(0, 80);
      };

      title = `${route.operator} · ${route.code}`.slice(0, 140);
      subtitle = `${route.serviceClass} · ${route.departureTime} – ${route.arrivalTime}`.slice(0, 180);
      origin = formatStop(resolvedOrigin, cleanBoarding);
      destination = formatStop(resolvedDestination, cleanDropping);
      totalAmount = Math.round(route.price * passengers);
    }

    const emailBody =
      category === 'hotel'
        ? `Hello ${passengerNames[0]},\n\nYour hotel reservation is confirmed.\n\nBooking Reference: ${pnr}\nHotel: ${title}\nCheck-in: ${travelDate}\nCheck-out: ${checkOutDate}\nGuests: ${passengers}\nTotal: ₹${totalAmount.toLocaleString('en-IN')}\n\nThank you for booking with TravelGo.`
        : `Hello ${passengerNames[0]},\n\nYour ${category} booking is confirmed.\n\nPNR: ${pnr}\nService: ${title}\nRoute: ${origin} → ${destination}\nDate: ${travelDate}\nSeats: ${seats.join(', ')}\nTravelers: ${passengerNames.join(', ')}\nTotal: ₹${totalAmount.toLocaleString('en-IN')}\n\nTrack your trip anytime from My Bookings in TravelGo.`;

    db.prepare(
      `INSERT INTO bookings (
        id, pnr, user_id, category, item_id, title, subtitle, origin, destination,
        travel_date, check_out_date, passengers, seats_json, passenger_names_json,
        contact_email, total_amount, status, created_at, cancelled_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, NULL)`
    ).run(
      bookingId,
      pnr,
      user.id,
      category,
      itemId,
      title,
      subtitle,
      origin,
      destination,
      travelDate,
      checkOutDate,
      passengers,
      JSON.stringify(seats),
      JSON.stringify(passengerNames),
      user.email,
      totalAmount,
      nowIso
    );

    const confirmLogId = generateId('log');
    const confirmSubject = `Booking Confirmed: ${pnr} — ${title}`.slice(0, 180);
    const confirmBody = emailBody.slice(0, 2000);

    db.prepare(
      `INSERT INTO email_logs (id, user_id, booking_id, recipient_email, subject, body, type, is_read, delivery_status, delivery_note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'booking_confirmation', 0, 'inbox', ?, ?)`
    ).run(
      confirmLogId,
      user.id,
      bookingId,
      user.email,
      confirmSubject,
      confirmBody,
      isSmtpConfigured() ? 'Sending to your email inbox...' : 'Saved privately in your TravelGo Mail Inbox.',
      nowIso
    );

    db.exec('COMMIT;');

    dispatchNotificationEmail({
      logId: confirmLogId,
      to: user.email,
      subject: confirmSubject,
      body: confirmBody,
      type: 'booking_confirmation',
    });
  } catch {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: 'Unable to save booking. Please try again.' });
    return;
  }

  res.status(201).json({
    booking: {
      id: bookingId,
      pnr,
      userId: user.id,
      category,
      itemId,
      title,
      subtitle,
      origin,
      destination,
      travelDate,
      checkOutDate,
      passengers,
      seats,
      passengerNames,
      contactEmail: user.email,
      totalAmount,
      status: 'confirmed',
      createdAt: nowIso,
      cancelledAt: null,
    },
  });
});

app.post('/api/bookings/:id/cancel', requireAuth, (req: AuthenticatedRequest, res) => {
  const bookingId = String(req.params.id ?? '').trim();
  const user = req.user!;
  const nowIso = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE;');
  try {
    const row = db
      .prepare('SELECT * FROM bookings WHERE id = ? AND user_id = ?')
      .get(bookingId, user.id) as Record<string, unknown> | undefined;

    if (!row) {
      db.exec('ROLLBACK;');
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (row.status === 'cancelled') {
      db.exec('COMMIT;');
      res.json({ booking: mapBookingRow(row) });
      return;
    }

    db.prepare(
      `UPDATE bookings SET status = 'cancelled', cancelled_at = ? WHERE id = ? AND user_id = ?`
    ).run(nowIso, bookingId, user.id);

    const mapped = mapBookingRow({ ...row, status: 'cancelled', cancelled_at: nowIso });
    const cancelLogId = generateId('log');
    const cancelSubject = `Cancellation Alert: ${mapped.pnr} — ${mapped.title}`.slice(0, 180);
    const cancelBody = `Hello ${mapped.passengerNames[0] || 'Traveler'},\n\nYour booking ${mapped.pnr} (${mapped.title}) for ${mapped.travelDate} has been cancelled.\n\nRefund Amount: ₹${mapped.totalAmount.toLocaleString('en-IN')}\nAny reserved seats have been released immediately.`;

    db.prepare(
      `INSERT INTO email_logs (id, user_id, booking_id, recipient_email, subject, body, type, is_read, delivery_status, delivery_note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'cancellation_alert', 0, 'inbox', ?, ?)`
    ).run(
      cancelLogId,
      user.id,
      bookingId,
      user.email,
      cancelSubject,
      cancelBody,
      isSmtpConfigured() ? 'Sending to your email inbox...' : 'Saved privately in your TravelGo Mail Inbox.',
      nowIso
    );

    db.exec('COMMIT;');

    dispatchNotificationEmail({
      logId: cancelLogId,
      to: user.email,
      subject: cancelSubject,
      body: cancelBody,
      type: 'cancellation_alert',
    });

    res.json({ booking: mapped });
  } catch {
    db.exec('ROLLBACK;');
    res.status(500).json({ error: 'Unable to cancel booking right now.' });
  }
});

app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT id, booking_id, recipient_email, subject, body, type, is_read, delivery_status, delivery_note, created_at
       FROM email_logs
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 100`
    )
    .all(req.user!.id) as Array<Record<string, unknown>>;

  const notifications = rows.map((d) => ({
    id: String(d.id),
    bookingId: d.booking_id ? String(d.booking_id) : null,
    recipientEmail: String(d.recipient_email),
    subject: String(d.subject),
    body: String(d.body),
    type: String(d.type),
    isRead: Number(d.is_read) === 1,
    deliveryStatus:
      d.delivery_status === 'sent' || d.delivery_status === 'failed'
        ? d.delivery_status
        : 'inbox',
    deliveryNote: d.delivery_note ? String(d.delivery_note) : null,
    createdAt: String(d.created_at),
  }));

  res.json({
    notifications,
    unreadCount: notifications.filter((n) => !n.isRead).length,
    smtpConfigured: isSmtpConfigured(),
  });
});

app.post('/api/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
  const noteId = String(req.params.id ?? '').trim();
  const result = db
    .prepare('UPDATE email_logs SET is_read = 1 WHERE id = ? AND user_id = ?')
    .run(noteId, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare('UPDATE email_logs SET is_read = 1 WHERE user_id = ? AND is_read = 0').run(
    req.user!.id
  );
  res.json({ ok: true });
});

async function startServer(): Promise<void> {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TravelGo server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TravelGo server:', err);
  process.exit(1);
});
