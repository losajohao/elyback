import argon2 from 'argon2';
import type { HashOptions } from 'argon2';
import { createHash, randomUUID } from 'node:crypto';
import { Client } from 'pg';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { Test, type TestingModule } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { AppModule } from '../src/app.module.js';
import { configureHttpApplication } from '../src/http-application.js';
import { validateTestDatabaseUrl } from './test-database-url.js';

const passwordOptions: HashOptions = {
  type: 2 as const,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

interface Fixture {
  activeInstitutionId: string;
  suspendedInstitutionId: string;
  studentUserId: string;
  suspendedMembershipUserId: string;
  suspendedInstitutionUserId: string;
  staffUserId: string;
  studentMembershipId: string;
  suspendedMembershipId: string;
  suspendedInstitutionMembershipId: string;
}

function database(): Client {
  if (!client)
    throw new Error('The auth e2e PostgreSQL client is not connected.');
  return client;
}

function responseBody(response: request.Response): Record<string, unknown> {
  const value: unknown = JSON.parse(response.text);
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Expected an object response body.');
  }
  return value as Record<string, unknown>;
}

function objectValue(value: unknown): Record<string, unknown> | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined;
  }
  return value as Record<string, unknown>;
}

async function addUser(
  fullName: string,
  email: string | null,
  passwordHash: string,
) {
  const id = randomUUID();
  await database().query(
    'INSERT INTO public.users (id, full_name, email, password_hash) VALUES ($1, $2, $3, $4)',
    [id, fullName, email, passwordHash],
  );
  return id;
}

async function addMembership(
  institutionId: string,
  userId: string,
  username: string,
  status = 'active',
) {
  const id = randomUUID();
  await database().query(
    'INSERT INTO public.memberships (id, institution_id, user_id, username, status) VALUES ($1, $2, $3, $4, $5)',
    [id, institutionId, userId, username, status],
  );
  await database().query(
    `INSERT INTO public.membership_roles (institution_id, membership_id, role)
     VALUES ($1, $2, 'student')`,
    [institutionId, id],
  );
  return id;
}

let client: Client | undefined;
let app: INestApplication<App>;
let fixture: Fixture;

describe('Authentication endpoints (PostgreSQL e2e)', () => {
  beforeAll(async () => {
    const connectionString = validateTestDatabaseUrl(
      process.env['TEST_DATABASE_URL'],
    );
    const url = new URL(connectionString);
    if (
      url.hostname !== 'localhost' ||
      decodeURIComponent(url.pathname.slice(1)) !== 'ely_test' ||
      process.env['DATABASE_URL'] !== connectionString
    ) {
      throw new Error(
        'Auth e2e tests require DATABASE_URL=TEST_DATABASE_URL on localhost/ely_test.',
      );
    }

    client = new Client({ connectionString });
    await client.connect();

    const activeInstitutionId = randomUUID();
    const suspendedInstitutionId = randomUUID();
    const activeCode = `auth-${randomUUID().slice(0, 8)}`;
    const suspendedCode = `auth-suspended-${randomUUID().slice(0, 8)}`;
    await database().query(
      `INSERT INTO public.institutions (id, name, slug, status)
       VALUES ($1, 'Auth active institution', $2, 'active'),
              ($3, 'Auth suspended institution', $4, 'suspended')`,
      [activeInstitutionId, activeCode, suspendedInstitutionId, suspendedCode],
    );

    const studentPasswordHash = await argon2.hash(
      'student-password-42',
      passwordOptions,
    );
    const staffPasswordHash = await argon2.hash(
      'staff-password-84',
      passwordOptions,
    );
    const studentUserId = await addUser(
      'E2E Student',
      null,
      studentPasswordHash,
    );
    const suspendedMembershipUserId = await addUser(
      'E2E Suspended Membership',
      null,
      studentPasswordHash,
    );
    const suspendedInstitutionUserId = await addUser(
      'E2E Suspended Institution',
      null,
      studentPasswordHash,
    );
    const staffUserId = await addUser(
      'E2E Staff',
      `auth-${randomUUID()}@example.test`,
      staffPasswordHash,
    );
    const studentMembershipId = await addMembership(
      activeInstitutionId,
      studentUserId,
      'student.e2e',
    );
    const suspendedMembershipId = await addMembership(
      activeInstitutionId,
      suspendedMembershipUserId,
      'suspended.e2e',
      'suspended',
    );
    const suspendedInstitutionMembershipId = await addMembership(
      suspendedInstitutionId,
      suspendedInstitutionUserId,
      'closed.e2e',
    );
    await database().query(
      `INSERT INTO public.memberships (id, institution_id, user_id)
       VALUES ($1, $2, $3)`,
      [randomUUID(), activeInstitutionId, staffUserId],
    );
    const staffMembership = await database().query<{ id: string }>(
      'SELECT id FROM public.memberships WHERE user_id = $1 AND institution_id = $2',
      [staffUserId, activeInstitutionId],
    );
    await database().query(
      `INSERT INTO public.membership_roles (institution_id, membership_id, role)
       VALUES ($1, $2, 'teacher')`,
      [activeInstitutionId, staffMembership.rows[0]?.id],
    );
    fixture = {
      activeInstitutionId,
      suspendedInstitutionId,
      studentUserId,
      suspendedMembershipUserId,
      suspendedInstitutionUserId,
      staffUserId,
      studentMembershipId,
      suspendedMembershipId,
      suspendedInstitutionMembershipId,
    };

    const testingModule: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = testingModule.createNestApplication();
    configureHttpApplication(app);
    await app.init();
  });

  afterAll(async () => {
    try {
      if (fixture && client) {
        const userIds = [
          fixture.studentUserId,
          fixture.suspendedMembershipUserId,
          fixture.suspendedInstitutionUserId,
          fixture.staffUserId,
        ];
        await database().query(
          'DELETE FROM public.sessions WHERE user_id = ANY($1::uuid[])',
          [userIds],
        );
        await database().query(
          'DELETE FROM public.memberships WHERE user_id = ANY($1::uuid[])',
          [userIds],
        );
        await database().query(
          'DELETE FROM public.users WHERE id = ANY($1::uuid[])',
          [userIds],
        );
        await database().query(
          'DELETE FROM public.institutions WHERE id = ANY($1::uuid[])',
          [[fixture.activeInstitutionId, fixture.suspendedInstitutionId]],
        );
      }
    } finally {
      if (app) await app.close();
      if (client) await client.end();
    }
  });

  it('logs in a student, sets a private session cookie, and serves auth/me', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login/student')
      .send({
        institutionCode: await institutionCode(fixture.activeInstitutionId),
        username: 'student.e2e',
        password: 'student-password-42',
      })
      .expect(201);

    const body = responseBody(response);
    const user = objectValue(body['user']);
    const institution = objectValue(user?.['institution']);
    expect(user?.['id']).toBe(fixture.studentUserId);
    expect(user?.['type']).toBe('student');
    expect(institution?.['id']).toBe(fixture.activeInstitutionId);
    expect(institution?.['membershipId']).toBe(fixture.studentMembershipId);
    expect(JSON.stringify(body)).not.toMatch(/password|token|hash/i);
    const cookie = response.headers['set-cookie'][0];
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toMatch(/SameSite=Strict/i);

    const token = cookie.split(';', 1)[0]?.split('=', 2)[1];
    expect(token).toBeDefined();
    const stored = await database().query<{
      token_hash: string;
      expires_at: Date;
    }>(
      'SELECT token_hash, expires_at FROM public.sessions WHERE user_id = $1',
      [fixture.studentUserId],
    );
    expect(stored.rows[0]?.token_hash).toBe(
      createHash('sha256')
        .update(decodeURIComponent(token ?? ''))
        .digest('hex'),
    );
    const remainingLifetime =
      new Date(stored.rows[0]?.expires_at ?? 0).getTime() - Date.now();
    expect(remainingLifetime).toBeGreaterThan(7 * 24 * 60 * 60 * 1000 - 10_000);
    expect(remainingLifetime).toBeLessThanOrEqual(7 * 24 * 60 * 60 * 1000);

    const me = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookie.split(';', 1)[0] ?? '')
      .expect(200);
    expect(responseBody(me)['user']).toMatchObject({
      id: fixture.studentUserId,
      type: 'student',
    });
  });

  it('logs in staff using email and password', async () => {
    const staff = await database().query<{ email: string }>(
      'SELECT email FROM public.users WHERE id = $1',
      [fixture.staffUserId],
    );
    const response = await request(app.getHttpServer())
      .post('/auth/login/staff')
      .send({ email: staff.rows[0]?.email, password: 'staff-password-84' })
      .expect(201);
    const body = responseBody(response);
    expect(body['user']).toMatchObject({
      id: fixture.staffUserId,
      type: 'staff',
    });
    expect(body['user']).not.toHaveProperty('passwordHash');
  });

  it('uses the same error for failed student and staff logins', async () => {
    const studentFailure = await request(app.getHttpServer())
      .post('/auth/login/student')
      .send({
        institutionCode: await institutionCode(fixture.activeInstitutionId),
        username: 'absent.e2e',
        password: 'incorrect-password',
      })
      .expect(401);
    const staffFailure = await request(app.getHttpServer())
      .post('/auth/login/staff')
      .send({ email: 'absent@example.test', password: 'incorrect-password' })
      .expect(401);
    expect(responseBody(studentFailure)).toEqual(responseBody(staffFailure));
  });

  it('rejects suspended memberships and suspended institutions', async () => {
    const suspendedMembershipCode = await institutionCode(
      fixture.activeInstitutionId,
    );
    const suspendedInstitutionCode = await institutionCode(
      fixture.suspendedInstitutionId,
    );
    for (const [institutionCodeValue, username] of [
      [suspendedMembershipCode, 'suspended.e2e'],
      [suspendedInstitutionCode, 'closed.e2e'],
    ]) {
      await request(app.getHttpServer())
        .post('/auth/login/student')
        .send({
          institutionCode: institutionCodeValue,
          username,
          password: 'student-password-42',
        })
        .expect(401);
    }
  });

  it('checks suspension again for an already issued session', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login/student')
      .send({
        institutionCode: await institutionCode(fixture.activeInstitutionId),
        username: 'student.e2e',
        password: 'student-password-42',
      })
      .expect(201);
    const cookie = response.headers['set-cookie'][0].split(';', 1)[0] ?? '';

    try {
      await database().query(
        "UPDATE public.memberships SET status = 'suspended' WHERE id = $1",
        [fixture.studentMembershipId],
      );
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', cookie)
        .expect(401);

      await database().query(
        "UPDATE public.memberships SET status = 'active' WHERE id = $1",
        [fixture.studentMembershipId],
      );
      await database().query(
        "UPDATE public.institutions SET status = 'suspended' WHERE id = $1",
        [fixture.activeInstitutionId],
      );
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', cookie)
        .expect(401);
    } finally {
      await database().query(
        "UPDATE public.memberships SET status = 'active' WHERE id = $1",
        [fixture.studentMembershipId],
      );
      await database().query(
        "UPDATE public.institutions SET status = 'active' WHERE id = $1",
        [fixture.activeInstitutionId],
      );
    }
  });

  it('has row-level security enabled on the sessions table', async () => {
    const result = await database().query<{ relrowsecurity: boolean }>(
      `SELECT relrowsecurity FROM pg_class WHERE oid = 'public.sessions'::regclass`,
    );
    expect(result.rows[0]?.relrowsecurity).toBe(true);
  });

  it('logout removes a session and clears the cookie', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login/student')
      .send({
        institutionCode: await institutionCode(fixture.activeInstitutionId),
        username: 'student.e2e',
        password: 'student-password-42',
      })
      .expect(201);
    const cookie = response.headers['set-cookie'][0];
    const logout = await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Cookie', cookie.split(';', 1)[0] ?? '')
      .expect(201);
    expect(logout.headers['set-cookie'][0]).toMatch(
      /Expires=Thu, 01 Jan 1970/i,
    );
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookie.split(';', 1)[0] ?? '')
      .expect(401);
  });
});

async function institutionCode(institutionId: string): Promise<string> {
  const result = await database().query<{ slug: string }>(
    'SELECT slug FROM public.institutions WHERE id = $1',
    [institutionId],
  );
  return result.rows[0]?.slug ?? '';
}
// SQL directo aquí prepara y limpia fixtures de autenticación para probar el comportamiento HTTP.
