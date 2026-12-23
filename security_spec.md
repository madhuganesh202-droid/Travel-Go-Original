# TravelGo Security Specification

## 1. Data Invariants
1. A `UserProfile` at `/users/{userId}` can only be read, created, or updated by the verified user whose `request.auth.uid == userId` and `email` matches `request.auth.token.email`. No client listing of user profiles is permitted.
2. A `Booking` at `/bookings/{bookingId}` belongs exclusively to `request.auth.uid`. Reads and list queries enforce `resource.data.userId == request.auth.uid`. Once a booking reaches terminal state `status == 'cancelled'`, no subsequent updates are allowed.
3. A `SeatLock` at `/seatLocks/{lockId}` contains no PII. It may only be created atomically alongside an existing booking document (`existsAfter`) belonging to the verified caller, and may only be deleted by its owner when that linked booking is transitioned to `cancelled` (`getAfter`).
4. An `EmailLog` at `/emailLogs/{logId}` is private and immutable: only the verified owner matching `userId == request.auth.uid` and `recipientEmail == request.auth.token.email` can create or read it. Updates and deletes are denied.
5. All timestamps (`createdAt`, `updatedAt`, `cancelledAt`) must match `request.time`. All document IDs match `^[a-zA-Z0-9_\-]+$` and are bounded to `<= 128` characters.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Booking Create**: `{ userId: "victim-uid", ... }` -> Denied (must equal `request.auth.uid`).
2. **Shadow Field Injection on Profile Create**: `{ userId: "u1", name: "Test", email: "a@b.co", isAdmin: true, createdAt: ..., updatedAt: ... }` -> Denied (`hasOnly` check).
3. **Unverified Email Write**: Valid booking payload with `request.auth.token.email_verified == false` -> Denied.
4. **Terminal State Bypass**: Updating a booking whose existing `status == 'cancelled'` back to `'confirmed'` -> Denied.
5. **Immutable Field Mutation**: Updating `totalAmount` or `pnr` on an existing booking -> Denied (`affectedKeys().hasOnly(['status', 'updatedAt', 'cancelledAt'])`).
6. **Spoofed Email on EmailLog**: `{ recipientEmail: "other@example.com", ... }` -> Denied (must equal `request.auth.token.email`).
7. **Orphan SeatLock Create**: Creating `/seatLocks/bus-1_2026-12-24_A1` without creating the referenced `bookingId` in the same batch -> Denied (`existsAfter`).
8. **Foreign SeatLock Delete**: Deleting another user's seat lock -> Denied (`existing().userId == request.auth.uid`).
9. **Oversized Array Poisoning**: Booking with `seats: ["A1","A2","A3","A4","A5","A6","A7"]` -> Denied (`.size() <= 6`).
10. **Client Timestamp Forgery**: Creating a booking with `createdAt: "2020-01-01T00:00:00Z"` -> Denied (`== request.time`).
11. **ID Poisoning**: Creating `/bookings/<1500-char-junk>` -> Denied (`isValidId` max length 128 + regex).
12. **PII Blanket Read**: Signed-in user B issuing `get(/users/userA)` or unscoped `list(/bookings)` -> Denied.

## 3. Red Team Audit Matrix
- `users`: Split/isolated PII (`isOwner` + verified email, no `list`, strict `hasAll`/`hasOnly`).
- `bookings`: Owner-scoped `get` and `list` (`resource.data.userId == request.auth.uid`), `isValidBooking` wraps both `create` and `update`, action-based `update` allowing only cancellation transition, terminal state locked.
- `seatLocks`: Zero PII, `isValidSeatLock` enforced, `existsAfter` / `getAfter` atomic coupling to booking lifecycle.
- `emailLogs`: Owner-scoped `get` and `list`, immutable (`update`/`delete` denied), recipient email bound to verified token email.
