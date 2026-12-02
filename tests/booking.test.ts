import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, before, describe, it } from 'node:test';
import app from '../src/app';
import { initDB, pool } from '../src/db';

let server: Server;
let baseUrl: string;

const uniqueTag = Date.now();
const organizerEmail = `book.org.${uniqueTag}@eventhive-booking-test.com`;
const otherOrganizerEmail = `book.other.org.${uniqueTag}@eventhive-booking-test.com`;
const attendeeEmail = `book.att.${uniqueTag}@eventhive-booking-test.com`;
const password = 'securePassword123';

let organizerToken: string;
let otherOrganizerToken: string;
let attendeeToken: string;
let attendeeId: number;
let futureEventId: number;
let pastEventId: number;

async function requestJson(
  path: string,
  options: { method?: string; body?: unknown; authHeader?: string } = {},
) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.authHeader !== undefined) {
    headers.Authorization = options.authHeader;
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'POST',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = (await res.json()) as Record<string, any>;
  return { status: res.status, data };
}

describe('EventHive Bookings API - Book Tickets (Endpoint 8)', () => {
  before(async () => {
    await initDB();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const address = server.address();
        if (!address || typeof address === 'string') {
          throw new Error('Failed to bind ephemeral test port');
        }
        baseUrl = `http://127.0.0.1:${address.port}/api/v1`;
        resolve();
      });
    });

    // Seed organizer, other organizer, and attendee
    for (const u of [
      { name: 'Event Organizer', email: organizerEmail, role: 'organizer' },
      { name: 'Other Organizer', email: otherOrganizerEmail, role: 'organizer' },
      { name: 'Ticket Attendee', email: attendeeEmail, role: 'attendee' },
    ]) {
      await requestJson('/auth/signup', {
        body: { name: u.name, email: u.email, password, role: u.role },
      });
    }

    const orgLogin = await requestJson('/auth/login', {
      body: { email: organizerEmail, password },
    });
    organizerToken = orgLogin.data.data.token;

    const otherOrgLogin = await requestJson('/auth/login', {
      body: { email: otherOrganizerEmail, password },
    });
    otherOrganizerToken = otherOrgLogin.data.data.token;

    const attLogin = await requestJson('/auth/login', {
      body: { email: attendeeEmail, password },
    });
    attendeeToken = attLogin.data.data.token;
    attendeeId = attLogin.data.data.user.id;

    // Create a future event (10 seats, price 1500.00)
    const futureRes = await requestJson('/events', {
      authHeader: `Bearer ${organizerToken}`,
      body: {
        title: 'Future Booking Event',
        description: 'Event open for booking.',
        category: 'tech',
        date: '2027-12-10T10:00:00.000Z',
        location: 'Dhaka Tech Hub',
        total_seats: 10,
        price: 1500.0,
      },
    });
    futureEventId = futureRes.data.data.id;

    // Create a past event
    const pastRes = await requestJson('/events', {
      authHeader: `Bearer ${organizerToken}`,
      body: {
        title: 'Past Event',
        description: 'Event that already happened.',
        category: 'tech',
        date: '2020-01-01T10:00:00.000Z',
        location: 'Dhaka',
        total_seats: 20,
        price: 500.0,
      },
    });
    pastEventId = pastRes.data.data.id;
  });

  after(async () => {
    await pool
      .query('DELETE FROM users WHERE email LIKE $1', [
        '%@eventhive-booking-test.com',
      ])
      .catch(() => {});

    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    await pool.end().catch(() => {});
  });

  it('books tickets as attendee, decrements available_seats, and returns 201 with total_price string', async () => {
    const { status, data: body } = await requestJson('/bookings', {
      authHeader: `Bearer ${attendeeToken}`,
      body: { event_id: futureEventId, tickets_booked: 2 },
    });

    assert.equal(status, 201);
    assert.equal(body.success, true);
    assert.equal(body.message, 'Tickets booked successfully');
    assert.equal(typeof body.data.id, 'number');
    assert.equal(body.data.event_id, futureEventId);
    assert.equal(body.data.attendee_id, attendeeId);
    assert.equal(body.data.tickets_booked, 2);
    assert.equal(body.data.total_price, '3000.00');
    assert.equal(body.data.status, 'confirmed');
    assert.equal(typeof body.data.created_at, 'string');
    assert.equal(typeof body.data.updated_at, 'string');

    const eventCheck = await requestJson(`/events/${futureEventId}`, {
      method: 'GET',
    });
    assert.equal(eventCheck.data.data.available_seats, 8);
  });

  it('allows another organizer to book tickets (with raw Authorization token) (201)', async () => {
    const { status, data: body } = await requestJson('/bookings', {
      authHeader: otherOrganizerToken,
      body: { event_id: futureEventId, tickets_booked: 3 },
    });

    assert.equal(status, 201);
    assert.equal(body.success, true);
    assert.equal(body.data.total_price, '4500.00');

    const eventCheck = await requestJson(`/events/${futureEventId}`, {
      method: 'GET',
    });
    assert.equal(eventCheck.data.data.available_seats, 5);
  });

  it('returns 403 when organizer tries to book their own event', async () => {
    const { status, data: body } = await requestJson('/bookings', {
      authHeader: `Bearer ${organizerToken}`,
      body: { event_id: futureEventId, tickets_booked: 1 },
    });

    assert.equal(status, 403);
    assert.equal(body.success, false);
  });

  it('returns 400 when available seats are insufficient', async () => {
    const { status, data: body } = await requestJson('/bookings', {
      authHeader: `Bearer ${attendeeToken}`,
      body: { event_id: futureEventId, tickets_booked: 6 }, // only 5 left
    });

    assert.equal(status, 400);
    assert.equal(body.success, false);
  });

  it('returns 400 when event date has already passed', async () => {
    const { status, data: body } = await requestJson('/bookings', {
      authHeader: `Bearer ${attendeeToken}`,
      body: { event_id: pastEventId, tickets_booked: 1 },
    });

    assert.equal(status, 400);
    assert.equal(body.success, false);
  });

  it('returns 404 when event_id does not exist', async () => {
    const { status, data: body } = await requestJson('/bookings', {
      authHeader: `Bearer ${attendeeToken}`,
      body: { event_id: 99999999, tickets_booked: 1 },
    });

    assert.equal(status, 404);
    assert.equal(body.success, false);
  });

  it('returns 400 with field errors for invalid request body', async () => {
    const { status, data: body } = await requestJson('/bookings', {
      authHeader: `Bearer ${attendeeToken}`,
      body: { event_id: '1', tickets_booked: 0 },
    });

    assert.equal(status, 400);
    assert.equal(body.success, false);
    assert.ok(Array.isArray(body.errors));
    const fields = body.errors.map((e: { field: string }) => e.field);
    assert.ok(fields.includes('event_id'));
    assert.ok(fields.includes('tickets_booked'));
  });

  it('returns 401 when Authorization header is missing or invalid', async () => {
    const missing = await requestJson('/bookings', {
      body: { event_id: futureEventId, tickets_booked: 1 },
    });
    assert.equal(missing.status, 401);
    assert.equal(missing.data.success, false);

    const invalid = await requestJson('/bookings', {
      authHeader: 'Bearer bad.token.here',
      body: { event_id: futureEventId, tickets_booked: 1 },
    });
    assert.equal(invalid.status, 401);
    assert.equal(invalid.data.success, false);
  });

  describe('GET /api/v1/bookings (Endpoint 9)', () => {
    it('returns only the authenticated user bookings newest first with nested event object (200)', async () => {
      // Book a second time as attendee so we have 2 bookings to verify DESC ordering
      await requestJson('/bookings', {
        authHeader: `Bearer ${attendeeToken}`,
        body: { event_id: futureEventId, tickets_booked: 1 },
      });

      const { status, data: body } = await requestJson('/bookings', {
        method: 'GET',
        authHeader: `Bearer ${attendeeToken}`,
      });

      assert.equal(status, 200);
      assert.equal(body.success, true);
      assert.equal(body.message, 'Bookings retrieved successfully');
      assert.ok(Array.isArray(body.data));
      assert.equal(body.data.length, 2); // excludes otherOrganizerToken's booking

      // Newest first (tickets_booked: 1 was created second, tickets_booked: 2 first)
      assert.equal(body.data[0].tickets_booked, 1);
      assert.equal(body.data[0].total_price, '1500.00');
      assert.equal(body.data[1].tickets_booked, 2);
      assert.equal(body.data[1].total_price, '3000.00');

      const item = body.data[0];
      assert.equal(typeof item.id, 'number');
      assert.equal(item.status, 'confirmed');
      assert.equal(typeof item.created_at, 'string');
      assert.deepEqual(Object.keys(item.event).sort(), [
        'date',
        'id',
        'location',
        'title',
      ]);
      assert.equal(item.event.id, futureEventId);
      assert.equal(item.event.title, 'Future Booking Event');
      assert.equal(item.event.location, 'Dhaka Tech Hub');
    });

    it('accepts raw Authorization token and isolates bookings per user (200)', async () => {
      const { status, data: body } = await requestJson('/bookings', {
        method: 'GET',
        authHeader: otherOrganizerToken,
      });

      assert.equal(status, 200);
      assert.equal(body.data.length, 1);
      assert.equal(body.data[0].tickets_booked, 3);
      assert.equal(body.data[0].total_price, '4500.00');
    });

    it('returns 200 with empty array when user has no bookings', async () => {
      const { status, data: body } = await requestJson('/bookings', {
        method: 'GET',
        authHeader: `Bearer ${organizerToken}`,
      });

      assert.equal(status, 200);
      assert.equal(body.success, true);
      assert.equal(body.message, 'Bookings retrieved successfully');
      assert.deepEqual(body.data, []);
    });

    it('returns 401 when Authorization header is missing or invalid', async () => {
      const missing = await requestJson('/bookings', { method: 'GET' });
      assert.equal(missing.status, 401);
      assert.equal(missing.data.success, false);

      const invalid = await requestJson('/bookings', {
        method: 'GET',
        authHeader: 'Bearer invalid.jwt.token',
      });
      assert.equal(invalid.status, 401);
      assert.equal(invalid.data.success, false);
    });
  });

  describe('PATCH /api/v1/bookings/:id/cancel (Endpoint 10)', () => {
    let cancelTargetBookingId: number;
    let pastBookingId: number;

    before(async () => {
      // Create a fresh booking for attendee to cancel
      const bookRes = await requestJson('/bookings', {
        authHeader: `Bearer ${attendeeToken}`,
        body: { event_id: futureEventId, tickets_booked: 2 },
      });
      cancelTargetBookingId = bookRes.data.data.id;

      // Seed a confirmed booking on pastEventId to test past-event cancellation block
      const pastBookRes = await pool.query<{ id: number }>(
        `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
         VALUES ($1, $2, 1, 500.00, 'confirmed')
         RETURNING id`,
        [pastEventId, attendeeId],
      );
      pastBookingId = pastBookRes.rows[0]!.id;
    });

    it('returns 401 when Authorization header is missing or invalid', async () => {
      const missing = await requestJson(
        `/bookings/${cancelTargetBookingId}/cancel`,
        { method: 'PATCH' },
      );
      assert.equal(missing.status, 401);

      const invalid = await requestJson(
        `/bookings/${cancelTargetBookingId}/cancel`,
        { method: 'PATCH', authHeader: 'Bearer bad.token' },
      );
      assert.equal(invalid.status, 401);
    });

    it('returns 400 for invalid booking ID', async () => {
      for (const badId of ['abc', '0']) {
        const { status, data: body } = await requestJson(
          `/bookings/${badId}/cancel`,
          {
            method: 'PATCH',
            authHeader: `Bearer ${attendeeToken}`,
          },
        );
        assert.equal(status, 400);
        assert.equal(body.success, false);
      }
    });

    it('returns 404 when booking does not exist', async () => {
      const { status, data: body } = await requestJson(
        '/bookings/99999999/cancel',
        {
          method: 'PATCH',
          authHeader: `Bearer ${attendeeToken}`,
        },
      );
      assert.equal(status, 404);
      assert.equal(body.success, false);
    });

    it('returns 403 when another user tries to cancel the booking', async () => {
      // User with 0 bookings
      const orgAttempt = await requestJson(
        `/bookings/${cancelTargetBookingId}/cancel`,
        {
          method: 'PATCH',
          authHeader: `Bearer ${organizerToken}`,
        },
      );
      assert.equal(orgAttempt.status, 403);

      // User who has their own bookings
      const otherAttempt = await requestJson(
        `/bookings/${cancelTargetBookingId}/cancel`,
        {
          method: 'PATCH',
          authHeader: `Bearer ${otherOrganizerToken}`,
        },
      );
      assert.equal(otherAttempt.status, 403);
    });

    it('returns 400 when trying to cancel a booking for a past event', async () => {
      const { status, data: body } = await requestJson(
        `/bookings/${pastBookingId}/cancel`,
        {
          method: 'PATCH',
          authHeader: `Bearer ${attendeeToken}`,
        },
      );
      assert.equal(status, 400);
      assert.equal(body.success, false);
    });

    it('cancels booking, restores available_seats, and returns 200 (and 409 on retry)', async () => {
      const beforeEvent = await requestJson(`/events/${futureEventId}`, {
        method: 'GET',
      });
      const seatsBefore = beforeEvent.data.data.available_seats;

      const { status, data: body } = await requestJson(
        `/bookings/${cancelTargetBookingId}/cancel`,
        {
          method: 'PATCH',
          authHeader: attendeeToken, // also verifies raw token
        },
      );

      assert.equal(status, 200);
      assert.equal(body.success, true);
      assert.equal(body.message, 'Booking cancelled successfully');
      assert.equal(body.data.id, cancelTargetBookingId);
      assert.equal(body.data.event_id, futureEventId);
      assert.equal(body.data.attendee_id, attendeeId);
      assert.equal(body.data.tickets_booked, 2);
      assert.equal(body.data.total_price, '3000.00');
      assert.equal(body.data.status, 'cancelled');
      assert.equal(typeof body.data.created_at, 'string');
      assert.equal(typeof body.data.updated_at, 'string');

      const afterEvent = await requestJson(`/events/${futureEventId}`, {
        method: 'GET',
      });
      assert.equal(afterEvent.data.data.available_seats, seatsBefore + 2);

      // Re-cancelling should return 409 Conflict
      const retry = await requestJson(
        `/bookings/${cancelTargetBookingId}/cancel`,
        {
          method: 'PATCH',
          authHeader: `Bearer ${attendeeToken}`,
        },
      );
      assert.equal(retry.status, 409);
      assert.equal(retry.data.success, false);
    });
  });
});
