import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, before, describe, it } from 'node:test';
import app from '../src/app';
import { initDB, pool } from '../src/db';

let server: Server;
let baseUrl: string;

const uniqueTag = Date.now();
const organizerEmail = `org.${uniqueTag}@eventhive-event-test.com`;
const attendeeEmail = `att.${uniqueTag}@eventhive-event-test.com`;
const password = 'securePassword123';

let organizerId: number;
let organizerToken: string;
let attendeeToken: string;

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

describe('EventHive Events API - Create Event (Endpoint 3)', () => {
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

    // Seed organizer & attendee users via auth endpoints
    await requestJson('/auth/signup', {
      body: {
        name: 'Sarah Organizer',
        email: organizerEmail,
        password,
        role: 'organizer',
      },
    });
    const orgLogin = await requestJson('/auth/login', {
      body: { email: organizerEmail, password },
    });
    organizerToken = orgLogin.data.data.token;
    organizerId = orgLogin.data.data.user.id;

    await requestJson('/auth/signup', {
      body: {
        name: 'John Attendee',
        email: attendeeEmail,
        password,
        role: 'attendee',
      },
    });
    const attLogin = await requestJson('/auth/login', {
      body: { email: attendeeEmail, password },
    });
    attendeeToken = attLogin.data.data.token;
  });

  after(async () => {
    await pool
      .query(
        'DELETE FROM users WHERE email LIKE $1',
        ['%@eventhive-event-test.com'],
      )
      .catch(() => {});

    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    await pool.end().catch(() => {});
  });

  const validEventPayload = {
    title: 'TypeScript Advanced Architecture',
    description: 'Deep dive into enterprise TS patterns and modular design.',
    category: 'tech',
    date: '2026-12-10T10:00:00.000Z',
    location: 'Dhaka Tech Hub',
    total_seats: 50,
    price: 1500.0,
  };

  it('creates an event with Bearer token and returns 201 with exact shape', async () => {
    const { status, data: body } = await requestJson('/events', {
      authHeader: `Bearer ${organizerToken}`,
      body: validEventPayload,
    });

    assert.equal(status, 201);
    assert.equal(body.success, true);
    assert.equal(body.message, 'Event created successfully');
    assert.equal(typeof body.data.id, 'number');
    assert.equal(body.data.title, validEventPayload.title);
    assert.equal(body.data.description, validEventPayload.description);
    assert.equal(body.data.category, validEventPayload.category);
    assert.equal(body.data.location, validEventPayload.location);
    assert.equal(body.data.total_seats, 50);
    assert.equal(body.data.available_seats, 50);
    assert.equal(body.data.price, '1500.00');
    assert.equal(body.data.organizer_id, organizerId);
    assert.equal(typeof body.data.created_at, 'string');
    assert.equal(typeof body.data.updated_at, 'string');
  });

  it('accepts raw Authorization: <JWT_TOKEN> without Bearer prefix', async () => {
    const { status, data: body } = await requestJson('/events', {
      authHeader: organizerToken,
      body: {
        ...validEventPayload,
        title: 'Raw Token Event',
        price: 0,
      },
    });

    assert.equal(status, 201);
    assert.equal(body.success, true);
    assert.equal(body.data.price, '0.00');
    assert.equal(body.data.organizer_id, organizerId);
  });

  it('uses organizer_id from JWT even if spoofed in request body', async () => {
    const { status, data: body } = await requestJson('/events', {
      authHeader: `Bearer ${organizerToken}`,
      body: {
        ...validEventPayload,
        title: 'Spoof Test Event',
        organizer_id: 999999,
      },
    });

    assert.equal(status, 201);
    assert.equal(body.data.organizer_id, organizerId);
  });

  it('returns 401 when Authorization header is missing', async () => {
    const { status, data: body } = await requestJson('/events', {
      body: validEventPayload,
    });

    assert.equal(status, 401);
    assert.equal(body.success, false);
  });

  it('returns 401 when JWT token is invalid', async () => {
    const { status, data: body } = await requestJson('/events', {
      authHeader: 'Bearer invalid.jwt.token',
      body: validEventPayload,
    });

    assert.equal(status, 401);
    assert.equal(body.success, false);
  });

  it('returns 403 when caller has attendee role', async () => {
    const { status, data: body } = await requestJson('/events', {
      authHeader: `Bearer ${attendeeToken}`,
      body: validEventPayload,
    });

    assert.equal(status, 403);
    assert.equal(body.success, false);
  });

  it('returns 400 with field errors when total_seats <= 0, price < 0, or invalid date', async () => {
    const { status, data: body } = await requestJson('/events', {
      authHeader: `Bearer ${organizerToken}`,
      body: {
        ...validEventPayload,
        date: 'not-a-date',
        total_seats: 0,
        price: -10,
      },
    });

    assert.equal(status, 400);
    assert.equal(body.success, false);
    assert.ok(Array.isArray(body.errors));
    const fields = body.errors.map((e: { field: string }) => e.field);
    assert.ok(fields.includes('date'));
    assert.ok(fields.includes('total_seats'));
    assert.ok(fields.includes('price'));
  });

  it('returns 400 when price has more than 2 decimal places', async () => {
    const { status, data: body } = await requestJson('/events', {
      authHeader: `Bearer ${organizerToken}`,
      body: {
        ...validEventPayload,
        price: 10.123,
      },
    });

    assert.equal(status, 400);
    assert.equal(body.success, false);
    assert.ok(body.errors.some((e: { field: string }) => e.field === 'price'));
  });

  it('returns 400 when request body is empty', async () => {
    const { status, data: body } = await requestJson('/events', {
      authHeader: `Bearer ${organizerToken}`,
      body: {},
    });

    assert.equal(status, 400);
    assert.equal(body.success, false);
    assert.ok(Array.isArray(body.errors) && body.errors.length > 0);
  });

  describe('GET /api/v1/events (Endpoint 4)', () => {
    it('returns all events publicly ordered by created_at DESC (newest first)', async () => {
      const { status, data: body } = await requestJson('/events', {
        method: 'GET',
      });

      assert.equal(status, 200);
      assert.equal(body.success, true);
      assert.equal(body.message, 'Events retrieved successfully');
      assert.ok(Array.isArray(body.data) && body.data.length >= 3);

      for (let i = 1; i < body.data.length; i++) {
        const prev = new Date(body.data[i - 1].created_at).getTime();
        const curr = new Date(body.data[i].created_at).getTime();
        assert.ok(prev >= curr, 'Events should be ordered newest first');
      }
    });

    it('filters events case-insensitively by title via ?search=', async () => {
      const { status, data: body } = await requestJson(
        '/events?search=typescript',
        { method: 'GET' },
      );

      assert.equal(status, 200);
      assert.equal(body.success, true);
      assert.ok(body.data.length >= 1);
      assert.ok(
        body.data.some((e: { title: string }) =>
          e.title.includes('TypeScript Advanced Architecture'),
        ),
      );
    });

    it('filters events by partial match on description via ?search=', async () => {
      const { status, data: body } = await requestJson(
        '/events?search=modular',
        { method: 'GET' },
      );

      assert.equal(status, 200);
      assert.equal(body.success, true);
      assert.ok(body.data.length >= 1);
      assert.ok(
        body.data.some((e: { description: string }) =>
          e.description.toLowerCase().includes('modular'),
        ),
      );
    });

    it('returns 200 with empty array when search matches nothing', async () => {
      const { status, data: body } = await requestJson(
        `/events?search=nonexistent_query_${uniqueTag}`,
        { method: 'GET' },
      );

      assert.equal(status, 200);
      assert.equal(body.success, true);
      assert.equal(body.message, 'Events retrieved successfully');
      assert.deepEqual(body.data, []);
    });
  });

  describe('GET /api/v1/events/:id (Endpoint 5)', () => {
    it('returns 200 with event and organizer { id, name, email }', async () => {
      const listRes = await requestJson('/events?search=TypeScript', {
        method: 'GET',
      });
      const targetId = listRes.data.data[0].id;

      const { status, data: body } = await requestJson(`/events/${targetId}`, {
        method: 'GET',
      });

      assert.equal(status, 200);
      assert.equal(body.success, true);
      assert.equal(body.message, 'Event retrieved successfully');
      assert.equal(body.data.id, targetId);
      assert.equal(body.data.organizer_id, organizerId);
      assert.deepEqual(body.data.organizer, {
        id: organizerId,
        name: 'Sarah Organizer',
        email: organizerEmail,
      });
    });

    it('returns 400 for invalid event ID (non-numeric, 0, or negative)', async () => {
      for (const badId of ['abc', '0', '-5']) {
        const { status, data: body } = await requestJson(`/events/${badId}`, {
          method: 'GET',
        });

        assert.equal(status, 400);
        assert.equal(body.success, false);
        assert.equal(body.message, 'Validation Error');
        assert.ok(body.errors.some((e: { field: string }) => e.field === 'id'));
        assert.equal(body.data, undefined);
      }
    });

    it('returns 404 when event does not exist', async () => {
      const { status, data: body } = await requestJson('/events/99999999', {
        method: 'GET',
      });

      assert.equal(status, 404);
      assert.equal(body.success, false);
      assert.equal(body.message, 'Event not found');
      assert.equal(body.data, undefined);
    });
  });

  describe('PATCH /api/v1/events/:id (Endpoint 6)', () => {
    let updateEventId: number;
    let otherOrganizerToken: string;
    let attendeeId: number;

    before(async () => {
      const createRes = await requestJson('/events', {
        method: 'POST',
        authHeader: `Bearer ${organizerToken}`,
        body: {
          title: 'Original Event Title',
          description: 'Original description.',
          category: 'tech',
          date: '2026-12-20T10:00:00.000Z',
          location: 'Dhaka',
          total_seats: 50,
          price: 1500,
        },
      });
      updateEventId = createRes.data.data.id;

      const otherOrgEmail = `other.org.${uniqueTag}@eventhive-event-test.com`;
      await requestJson('/auth/signup', {
        body: {
          name: 'Other Organizer',
          email: otherOrgEmail,
          password,
          role: 'organizer',
        },
      });
      const otherLogin = await requestJson('/auth/login', {
        body: { email: otherOrgEmail, password },
      });
      otherOrganizerToken = otherLogin.data.data.token;

      const attRes = await pool.query<{ id: number }>(
        'SELECT id FROM users WHERE email = $1',
        [attendeeEmail],
      );
      attendeeId = attRes.rows[0]!.id;
    });

    it('updates provided fields and available_seats when no tickets are sold (200)', async () => {
      const { status, data: body } = await requestJson(
        `/events/${updateEventId}`,
        {
          method: 'PATCH',
          authHeader: `Bearer ${organizerToken}`,
          body: {
            title: 'TypeScript Masterclass',
            total_seats: 60,
          },
        },
      );

      assert.equal(status, 200);
      assert.equal(body.success, true);
      assert.equal(body.message, 'Event updated successfully');
      assert.equal(body.data.title, 'TypeScript Masterclass');
      assert.equal(body.data.description, 'Original description.');
      assert.equal(body.data.total_seats, 60);
      assert.equal(body.data.available_seats, 60);
    });

    it('keeps available_seats unchanged when total_seats is omitted (200)', async () => {
      const { status, data: body } = await requestJson(
        `/events/${updateEventId}`,
        {
          method: 'PATCH',
          authHeader: organizerToken, // also verifies raw token
          body: { price: 2000 },
        },
      );

      assert.equal(status, 200);
      assert.equal(body.data.price, '2000.00');
      assert.equal(body.data.total_seats, 60);
      assert.equal(body.data.available_seats, 60);
    });

    it('recalculates available_seats from confirmed bookings only and rejects total_seats < sold (200 & 400)', async () => {
      // Seed 10 confirmed + 5 cancelled tickets
      await pool.query(
        `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
         VALUES ($1, $2, 10, 20000.00, 'confirmed'),
                ($1, $2, 5, 10000.00, 'cancelled')`,
        [updateEventId, attendeeId],
      );

      // Update total_seats to 70 -> available_seats = 70 - 10 = 60
      const okRes = await requestJson(`/events/${updateEventId}`, {
        method: 'PATCH',
        authHeader: `Bearer ${organizerToken}`,
        body: { total_seats: 70 },
      });
      assert.equal(okRes.status, 200);
      assert.equal(okRes.data.data.total_seats, 70);
      assert.equal(okRes.data.data.available_seats, 60);

      // Update total_seats to 5 (< 10 confirmed sold) -> 400 Bad Request
      const badRes = await requestJson(`/events/${updateEventId}`, {
        method: 'PATCH',
        authHeader: `Bearer ${organizerToken}`,
        body: { total_seats: 5 },
      });
      assert.equal(badRes.status, 400);
      assert.equal(badRes.data.success, false);
    });

    it('returns 400 when request body is empty', async () => {
      const { status, data: body } = await requestJson(
        `/events/${updateEventId}`,
        {
          method: 'PATCH',
          authHeader: `Bearer ${organizerToken}`,
          body: {},
        },
      );

      assert.equal(status, 400);
      assert.equal(body.success, false);
    });

    it('returns 400 for invalid event ID', async () => {
      const { status, data: body } = await requestJson('/events/abc', {
        method: 'PATCH',
        authHeader: `Bearer ${organizerToken}`,
        body: { title: 'Updated' },
      });

      assert.equal(status, 400);
      assert.equal(body.success, false);
      assert.equal(body.data, undefined);
    });

    it('returns 401 when Authorization header is missing', async () => {
      const { status, data: body } = await requestJson(
        `/events/${updateEventId}`,
        {
          method: 'PATCH',
          body: { title: 'Updated' },
        },
      );

      assert.equal(status, 401);
      assert.equal(body.success, false);
    });

    it('returns 403 when caller is an attendee', async () => {
      const { status, data: body } = await requestJson(
        `/events/${updateEventId}`,
        {
          method: 'PATCH',
          authHeader: `Bearer ${attendeeToken}`,
          body: { title: 'Updated' },
        },
      );

      assert.equal(status, 403);
      assert.equal(body.success, false);
    });

    it('returns 403 when a different organizer tries to update the event', async () => {
      const { status, data: body } = await requestJson(
        `/events/${updateEventId}`,
        {
          method: 'PATCH',
          authHeader: `Bearer ${otherOrganizerToken}`,
          body: { title: 'Hijacked Title' },
        },
      );

      assert.equal(status, 403);
      assert.equal(body.success, false);
    });

    it('returns 404 when event does not exist', async () => {
      const { status, data: body } = await requestJson('/events/99999999', {
        method: 'PATCH',
        authHeader: `Bearer ${organizerToken}`,
        body: { title: 'Missing Event' },
      });

      assert.equal(status, 404);
      assert.equal(body.success, false);
    });
  });

  describe('DELETE /api/v1/events/:id (Endpoint 7)', () => {
    let deleteEventId: number;
    let cancelledOnlyEventId: number;
    let confirmedBookingEventId: number;
    let otherOrganizerToken: string;
    let attendeeId: number;

    before(async () => {
      const createRes1 = await requestJson('/events', {
        method: 'POST',
        authHeader: `Bearer ${organizerToken}`,
        body: { ...validEventPayload, title: 'Delete Plain Event' },
      });
      deleteEventId = createRes1.data.data.id;

      const createRes2 = await requestJson('/events', {
        method: 'POST',
        authHeader: `Bearer ${organizerToken}`,
        body: { ...validEventPayload, title: 'Delete Cancelled Only Event' },
      });
      cancelledOnlyEventId = createRes2.data.data.id;

      const createRes3 = await requestJson('/events', {
        method: 'POST',
        authHeader: `Bearer ${organizerToken}`,
        body: { ...validEventPayload, title: 'Delete Confirmed Event' },
      });
      confirmedBookingEventId = createRes3.data.data.id;

      const otherOrgEmail = `del.other.org.${uniqueTag}@eventhive-event-test.com`;
      await requestJson('/auth/signup', {
        body: {
          name: 'Delete Other Organizer',
          email: otherOrgEmail,
          password,
          role: 'organizer',
        },
      });
      const otherLogin = await requestJson('/auth/login', {
        body: { email: otherOrgEmail, password },
      });
      otherOrganizerToken = otherLogin.data.data.token;

      const attRes = await pool.query<{ id: number }>(
        'SELECT id FROM users WHERE email = $1',
        [attendeeEmail],
      );
      attendeeId = attRes.rows[0]!.id;

      await pool.query(
        `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
         VALUES ($1, $2, 2, 3000.00, 'cancelled'),
                ($3, $2, 1, 1500.00, 'confirmed')`,
        [cancelledOnlyEventId, attendeeId, confirmedBookingEventId],
      );
    });

    it('returns 400 when event has confirmed bookings', async () => {
      const { status, data: body } = await requestJson(
        `/events/${confirmedBookingEventId}`,
        {
          method: 'DELETE',
          authHeader: `Bearer ${organizerToken}`,
        },
      );

      assert.equal(status, 400);
      assert.equal(body.success, false);

      // Event should still exist
      const checkRes = await requestJson(`/events/${confirmedBookingEventId}`, {
        method: 'GET',
      });
      assert.equal(checkRes.status, 200);
    });

    it('returns 400 for invalid event ID', async () => {
      const { status, data: body } = await requestJson('/events/abc', {
        method: 'DELETE',
        authHeader: `Bearer ${organizerToken}`,
      });

      assert.equal(status, 400);
      assert.equal(body.success, false);
    });

    it('returns 401 when Authorization header is missing', async () => {
      const { status, data: body } = await requestJson(
        `/events/${deleteEventId}`,
        { method: 'DELETE' },
      );

      assert.equal(status, 401);
      assert.equal(body.success, false);
    });

    it('returns 403 when caller is an attendee', async () => {
      const { status, data: body } = await requestJson(
        `/events/${deleteEventId}`,
        {
          method: 'DELETE',
          authHeader: `Bearer ${attendeeToken}`,
        },
      );

      assert.equal(status, 403);
      assert.equal(body.success, false);
    });

    it('returns 403 when a different organizer tries to delete the event', async () => {
      const { status, data: body } = await requestJson(
        `/events/${deleteEventId}`,
        {
          method: 'DELETE',
          authHeader: `Bearer ${otherOrganizerToken}`,
        },
      );

      assert.equal(status, 403);
      assert.equal(body.success, false);
    });

    it('returns 404 when event does not exist', async () => {
      const { status, data: body } = await requestJson('/events/99999999', {
        method: 'DELETE',
        authHeader: `Bearer ${organizerToken}`,
      });

      assert.equal(status, 404);
      assert.equal(body.success, false);
    });

    it('deletes event with no bookings and returns 200 with data: null', async () => {
      const { status, data: body } = await requestJson(
        `/events/${deleteEventId}`,
        {
          method: 'DELETE',
          authHeader: `Bearer ${organizerToken}`,
        },
      );

      assert.equal(status, 200);
      assert.deepEqual(body, {
        success: true,
        message: 'Event deleted successfully',
        data: null,
      });

      const checkRes = await requestJson(`/events/${deleteEventId}`, {
        method: 'GET',
      });
      assert.equal(checkRes.status, 404);
    });

    it('deletes event with only cancelled bookings and cascades booking removal (200)', async () => {
      const { status, data: body } = await requestJson(
        `/events/${cancelledOnlyEventId}`,
        {
          method: 'DELETE',
          authHeader: organizerToken, // also verifies raw token
        },
      );

      assert.equal(status, 200);
      assert.deepEqual(body, {
        success: true,
        message: 'Event deleted successfully',
        data: null,
      });

      const bookingCheck = await pool.query(
        'SELECT id FROM bookings WHERE event_id = $1',
        [cancelledOnlyEventId],
      );
      assert.equal(bookingCheck.rows.length, 0);
    });
  });
});
