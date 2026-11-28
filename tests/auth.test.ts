import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, before, describe, it } from 'node:test';
import app from '../src/app';
import { initDB, pool } from '../src/db';
import { verifyToken } from '../src/utils/jwt';

let server: Server;
let baseUrl: string;

const uniqueTag = Date.now();
const organizerEmail = `sarah.org.${uniqueTag}@eventhive-test.com`;
const attendeeEmail = `john.att.${uniqueTag}@eventhive-test.com`;
const password = 'securePassword123';

async function postJson(path: string, body: unknown) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as Record<string, any>;
  return { status: res.status, data };
}

describe('EventHive Auth API (Assignment 2 Spec)', () => {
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
  });

  after(async () => {
    await pool
      .query('DELETE FROM users WHERE email LIKE $1', ['%@eventhive-test.com'])
      .catch(() => {});

    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    await pool.end().catch(() => {});
  });

  describe('POST /api/v1/auth/signup', () => {
    it('registers an organizer and returns 201 with exact response shape', async () => {
      const { status, data: body } = await postJson('/auth/signup', {
        name: 'Sarah Connor',
        email: organizerEmail,
        password,
        role: 'organizer',
      });

      assert.equal(status, 201);
      assert.equal(body.success, true);
      assert.equal(body.message, 'User registered successfully');
      assert.equal(typeof body.data.id, 'number');
      assert.equal(body.data.name, 'Sarah Connor');
      assert.equal(body.data.email, organizerEmail);
      assert.equal(body.data.role, 'organizer');
      assert.equal(typeof body.data.created_at, 'string');
      assert.equal(typeof body.data.updated_at, 'string');
      assert.equal(body.data.password, undefined);
      assert.equal(body.data.token, undefined);
    });

    it('defaults role to attendee when omitted and normalizes email', async () => {
      const { status, data: body } = await postJson('/auth/signup', {
        name: 'John Doe',
        email: `  ${attendeeEmail.toUpperCase()}  `,
        password,
      });

      assert.equal(status, 201);
      assert.equal(body.success, true);
      assert.equal(body.message, 'User registered successfully');
      assert.equal(body.data.email, attendeeEmail);
      assert.equal(body.data.role, 'attendee');
      assert.equal(body.data.password, undefined);
    });

    it('returns 409 when registering a duplicate email', async () => {
      const { status, data: body } = await postJson('/auth/signup', {
        name: 'Sarah Duplicate',
        email: organizerEmail,
        password,
      });

      assert.equal(status, 409);
      assert.equal(body.success, false);
      assert.equal(typeof body.message, 'string');
      assert.equal(body.stack, undefined);
    });

    it('returns 400 with field errors when role is invalid', async () => {
      const { status, data: body } = await postJson('/auth/signup', {
        name: 'Invalid Role User',
        email: `badrole.${uniqueTag}@eventhive-test.com`,
        password,
        role: 'admin',
      });

      assert.equal(status, 400);
      assert.equal(body.success, false);
      assert.ok(Array.isArray(body.errors));
      assert.ok(body.errors.some((e: { field: string }) => e.field === 'role'));
    });

    it('returns 400 with field errors for invalid email and short password', async () => {
      const { status, data: body } = await postJson('/auth/signup', {
        name: 'Bad Input',
        email: 'not-an-email',
        password: '123',
      });

      assert.equal(status, 400);
      assert.equal(body.success, false);
      assert.ok(Array.isArray(body.errors));
      const fields = body.errors.map((e: { field: string }) => e.field);
      assert.ok(fields.includes('email'));
      assert.ok(fields.includes('password'));
    });

    it('returns 400 with field errors when body is empty', async () => {
      const { status, data: body } = await postJson('/auth/signup', {});

      assert.equal(status, 400);
      assert.equal(body.success, false);
      assert.ok(Array.isArray(body.errors));
      const fields = body.errors.map((e: { field: string }) => e.field);
      assert.ok(fields.includes('name'));
      assert.ok(fields.includes('email'));
      assert.ok(fields.includes('password'));
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('logs in with valid credentials and returns 200 + JWT with { id, role }', async () => {
      const { status, data: body } = await postJson('/auth/login', {
        email: organizerEmail,
        password,
      });

      assert.equal(status, 200);
      assert.equal(body.success, true);
      assert.equal(body.message, 'Login successful');
      assert.equal(typeof body.data.token, 'string');
      assert.equal(body.data.user.name, 'Sarah Connor');
      assert.equal(body.data.user.email, organizerEmail);
      assert.equal(body.data.user.role, 'organizer');
      assert.equal(body.data.user.password, undefined);

      const decoded = verifyToken(body.data.token);
      assert.equal(decoded.id, body.data.user.id);
      assert.equal(decoded.role, 'organizer');
    });

    it('logs in with mixed-case / padded email', async () => {
      const { status, data: body } = await postJson('/auth/login', {
        email: `  ${organizerEmail.toUpperCase()} `,
        password,
      });

      assert.equal(status, 200);
      assert.equal(body.success, true);
      assert.equal(typeof body.data.token, 'string');
    });

    it('returns 401 with generic message for wrong password (even short password)', async () => {
      const { status, data: body } = await postJson('/auth/login', {
        email: organizerEmail,
        password: 'bad',
      });

      assert.equal(status, 401);
      assert.equal(body.success, false);
      assert.equal(body.message, 'Invalid email or password');
    });

    it('returns 401 with exact same message for non-existent email', async () => {
      const { status, data: body } = await postJson('/auth/login', {
        email: `nonexistent.${uniqueTag}@eventhive-test.com`,
        password,
      });

      assert.equal(status, 401);
      assert.equal(body.success, false);
      assert.equal(body.message, 'Invalid email or password');
    });

    it('returns 400 with field errors for invalid email and empty password', async () => {
      const { status, data: body } = await postJson('/auth/login', {
        email: 'invalid-email',
        password: '',
      });

      assert.equal(status, 400);
      assert.equal(body.success, false);
      assert.ok(Array.isArray(body.errors));
      const fields = body.errors.map((e: { field: string }) => e.field);
      assert.ok(fields.includes('email'));
      assert.ok(fields.includes('password'));
    });
  });

  describe('Health & 404 Fallback', () => {
    it('GET /health returns 200 OK', async () => {
      const healthUrl = baseUrl.replace('/api/v1', '/health');
      const res = await fetch(healthUrl);
      const body = (await res.json()) as Record<string, any>;
      assert.equal(res.status, 200);
      assert.equal(body.status, 'OK');
    });

    it('GET /api/v1/unknown-route returns 404', async () => {
      const res = await fetch(`${baseUrl}/unknown-route`);
      const body = (await res.json()) as Record<string, any>;
      assert.equal(res.status, 404);
      assert.equal(body.success, false);
    });
  });
});
