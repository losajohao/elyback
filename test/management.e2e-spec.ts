import argon2 from 'argon2';
import type { HashOptions } from 'argon2';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { Client } from 'pg';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureHttpApplication } from '../src/http-application.js';
import { createFirstPlatformAdmin } from '../src/commands/platform-admin-registration.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { validateTestDatabaseUrl } from './test-database-url.js';

const passwordOptions: HashOptions = {
  type: 2 as const,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

interface Fixture {
  schoolAId: string;
  schoolBId: string;
  platformAdminId: string;
  adminAId: string;
  adminBId: string;
  adminAEmail: string;
  adminBEmail: string;
  platformEmail: string;
  platformPassword: string;
}

let client: Client | undefined;
let app: INestApplication<App>;
let fixture: Fixture;

function database(): Client {
  if (!client)
    throw new Error('Management e2e PostgreSQL client is not connected.');
  return client;
}

async function addUser(
  fullName: string,
  email: string,
  password: string,
  isPlatformAdmin = false,
) {
  const id = randomUUID();
  const passwordHash = await argon2.hash(password, passwordOptions);
  await database().query(
    `INSERT INTO public.users (id, full_name, email, password_hash, is_platform_admin)
     VALUES ($1, $2, $3, $4, $5)`,
    [id, fullName, email, passwordHash, isPlatformAdmin],
  );
  return id;
}

async function addInstitution(name: string, slug: string) {
  const id = randomUUID();
  await database().query(
    'INSERT INTO public.institutions (id, name, slug) VALUES ($1, $2, $3)',
    [id, name, slug],
  );
  return id;
}

async function addMembership(institutionId: string, userId: string) {
  const id = randomUUID();
  await database().query(
    `INSERT INTO public.memberships (id, institution_id, user_id)
     VALUES ($1, $2, $3)`,
    [id, institutionId, userId],
  );
  await database().query(
    `INSERT INTO public.membership_roles (institution_id, membership_id, role)
     VALUES ($1, $2, 'admin')`,
    [institutionId, id],
  );
}

async function login(email: string, password: string) {
  const response = await request(app.getHttpServer())
    .post('/auth/login/staff')
    .send({ email, password })
    .expect(201);
  return response.headers['set-cookie'][0].split(';', 1)[0] ?? '';
}

function objectValue(value: unknown): Record<string, unknown> | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined;
  }
  return value as Record<string, unknown>;
}

function responseObject(response: request.Response): Record<string, unknown> {
  const value: unknown = JSON.parse(response.text);
  const object = objectValue(value);
  if (!object) throw new Error('Expected an object response body.');
  return object;
}

function responseArray(response: request.Response): unknown[] {
  const value: unknown = JSON.parse(response.text);
  if (!Array.isArray(value))
    throw new Error('Expected an array response body.');
  return value;
}

describe('Platform and institution management (PostgreSQL e2e)', () => {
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
        'Management tests require DATABASE_URL=TEST_DATABASE_URL on localhost/ely_test.',
      );
    }
    client = new Client({ connectionString });
    await client.connect();

    const suffix = randomUUID().slice(0, 8);
    const schoolAId = await addInstitution(
      'Management School A',
      `mgmt-a-${suffix}`,
    );
    const schoolBId = await addInstitution(
      'Management School B',
      `mgmt-b-${suffix}`,
    );
    const platformEmail = `platform-${suffix}@example.test`;
    const adminAEmail = `admin-a-${suffix}@example.test`;
    const adminBEmail = `admin-b-${suffix}@example.test`;
    const adminAId = await addUser(
      'School A Admin',
      adminAEmail,
      'school-a-password-1',
    );
    const adminBId = await addUser(
      'School B Admin',
      adminBEmail,
      'school-b-password-1',
    );
    await addMembership(schoolAId, adminAId);
    await addMembership(schoolBId, adminBId);
    fixture = {
      schoolAId,
      schoolBId,
      platformAdminId: '',
      adminAId,
      adminBId,
      adminAEmail,
      adminBEmail,
      platformEmail,
      platformPassword: 'platform-test-password-1',
    };

    const testingModule: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = testingModule.createNestApplication();
    configureHttpApplication(app);
    await app.init();
    fixture.platformAdminId = await createFirstPlatformAdmin(
      app.get(PrismaService).db,
      {
        email: platformEmail,
        fullName: 'Platform E2E Admin',
        password: 'platform-test-password-1',
      },
    );
  });

  afterAll(async () => {
    try {
      if (fixture && client) {
        const createdInstitutions = await database().query<{ id: string }>(
          `SELECT id FROM public.institutions
           WHERE name = 'Created by ELY Admin' AND slug LIKE 'created-%'`,
        );
        const institutionIds = [
          fixture.schoolAId,
          fixture.schoolBId,
          ...createdInstitutions.rows.map((row) => row.id),
        ];
        const users = await database().query<{ id: string }>(
          `SELECT id FROM public.users
           WHERE id = $1 OR id = ANY(
             SELECT user_id FROM public.memberships WHERE institution_id = ANY($2::uuid[])
           )`,
          [fixture.platformAdminId, institutionIds],
        );
        const userIds = users.rows.map((row) => row.id);
        if (userIds.length) {
          await database().query(
            'DELETE FROM public.sessions WHERE user_id = ANY($1::uuid[])',
            [userIds],
          );
        }
        await database().query(
          'DELETE FROM public.memberships WHERE institution_id = ANY($1::uuid[])',
          [institutionIds],
        );
        if (userIds.length) {
          await database().query(
            'DELETE FROM public.users WHERE id = ANY($1::uuid[])',
            [userIds],
          );
        }
        await database().query(
          'DELETE FROM public.institutions WHERE id = ANY($1::uuid[])',
          [institutionIds],
        );
      }
    } finally {
      if (app) await app.close();
      if (client) await client.end();
    }
  });

  it('lets a platform administrator sign in without membership and manage institutions', async () => {
    const prisma = app.get(PrismaService).db;
    await expect(
      createFirstPlatformAdmin(prisma, {
        email: `second-platform-${randomUUID()}@example.test`,
        fullName: 'Second Platform Admin',
        password: 'second-platform-password-1',
      }),
    ).rejects.toThrow('A platform administrator already exists.');

    await database().query(
      'UPDATE public.users SET is_platform_admin = false WHERE id = $1',
      [fixture.platformAdminId],
    );
    const candidates = [
      {
        email: `concurrent-platform-a-${randomUUID()}@example.test`,
        fullName: 'Concurrent Platform A',
        password: 'concurrent-platform-password-a',
      },
      {
        email: `concurrent-platform-b-${randomUUID()}@example.test`,
        fullName: 'Concurrent Platform B',
        password: 'concurrent-platform-password-b',
      },
    ];
    const outcomes = await Promise.allSettled(
      candidates.map((candidate) =>
        createFirstPlatformAdmin(prisma, candidate),
      ),
    );
    const winnerIndex = outcomes.findIndex(
      (outcome) => outcome.status === 'fulfilled',
    );
    expect(winnerIndex).toBeGreaterThanOrEqual(0);
    expect(
      outcomes.filter((outcome) => outcome.status === 'fulfilled'),
    ).toHaveLength(1);
    const winner = outcomes[winnerIndex];
    if (winner?.status !== 'fulfilled') {
      throw new Error(
        'Concurrent platform administrator creation had no winner.',
      );
    }
    await database().query('DELETE FROM public.users WHERE id = $1', [
      fixture.platformAdminId,
    ]);
    fixture.platformAdminId = winner.value;
    fixture.platformEmail = candidates[winnerIndex]?.email ?? '';
    fixture.platformPassword = candidates[winnerIndex]?.password ?? '';
    const cookie = await login(fixture.platformEmail, fixture.platformPassword);
    const meResponse = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookie)
      .expect(200);
    expect(
      objectValue(responseObject(meResponse)['user'])?.['isPlatformAdmin'],
    ).toBe(true);
    const firstAdminEmail = `new-school-admin-${randomUUID()}@example.test`;
    const created = await request(app.getHttpServer())
      .post('/platform/institutions')
      .set('Cookie', cookie)
      .send({
        name: 'Created by ELY Admin',
        slug: `created-${randomUUID().slice(0, 8)}`,
        adminEmail: firstAdminEmail,
        adminFullName: 'New School Admin',
        adminPassword: 'new-school-admin-password-2',
      })
      .expect(201);
    const createdBody = responseObject(created);
    expect(createdBody['linkedExistingUser']).toBe(false);
    await request(app.getHttpServer())
      .post('/auth/login/staff')
      .send({ email: firstAdminEmail, password: 'new-school-admin-password-2' })
      .expect(201);
    const listed = await request(app.getHttpServer())
      .get('/platform/institutions')
      .set('Cookie', cookie)
      .expect(200);
    expect(
      responseArray(listed).some(
        (value) => objectValue(value)?.['id'] === createdBody['institutionId'],
      ),
    ).toBe(true);
    await request(app.getHttpServer())
      .post('/platform/institutions')
      .set('Cookie', cookie)
      .send({
        name: 'Cannot Assign Platform Admin',
        slug: `cannot-platform-${randomUUID().slice(0, 8)}`,
        adminEmail: `cannot-platform-${randomUUID()}@example.test`,
        adminFullName: 'Cannot Assign Platform Admin',
        adminPassword: 'cannot-assign-password-1',
        isPlatformAdmin: true,
      })
      .expect(400);
  });

  it('lets a school admin create and list teachers and students for only that school', async () => {
    const cookieA = await login(fixture.adminAEmail, 'school-a-password-1');
    const cookieB = await login(fixture.adminBEmail, 'school-b-password-1');

    const teacherEmail = `teacher-${randomUUID()}@example.test`;
    const teacher = await request(app.getHttpServer())
      .post(`/institutions/${fixture.schoolAId}/teachers`)
      .set('Cookie', cookieA)
      .send({
        email: teacherEmail,
        fullName: 'Created Teacher',
        password: 'teacher-created-password-1',
      })
      .expect(201);
    expect(responseObject(teacher)['linkedExistingUser']).toBe(false);
    const listedTeachers = await request(app.getHttpServer())
      .get(`/institutions/${fixture.schoolAId}/teachers`)
      .set('Cookie', cookieA)
      .expect(200);
    expect(
      responseArray(listedTeachers).some(
        (person) => objectValue(person)?.['email'] === teacherEmail,
      ),
    ).toBe(true);

    const studentUsername = `student.${randomUUID().slice(0, 8)}`;
    await request(app.getHttpServer())
      .post(`/institutions/${fixture.schoolAId}/students`)
      .set('Cookie', cookieA)
      .send({
        fullName: 'Created Student',
        username: studentUsername,
        password: 'student-pass-1',
      })
      .expect(201);
    const listedStudents = await request(app.getHttpServer())
      .get(`/institutions/${fixture.schoolAId}/students`)
      .set('Cookie', cookieA)
      .expect(200);
    expect(
      responseArray(listedStudents).some(
        (person) => objectValue(person)?.['username'] === studentUsername,
      ),
    ).toBe(true);

    await request(app.getHttpServer())
      .post(`/institutions/${fixture.schoolBId}/students`)
      .set('Cookie', cookieA)
      .send({
        fullName: 'Wrong School',
        username: `wrong.${randomUUID().slice(0, 8)}`,
        password: 'student-pass-1',
      })
      .expect(403);
    await request(app.getHttpServer())
      .post(`/institutions/${fixture.schoolAId}/students`)
      .set('Cookie', cookieB)
      .send({
        fullName: 'Wrong Admin',
        username: `wrong.${randomUUID().slice(0, 8)}`,
        password: 'student-pass-1',
      })
      .expect(403);

    await request(app.getHttpServer())
      .post('/auth/login/staff')
      .send({ email: teacherEmail, password: 'teacher-created-password-1' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/auth/login/student')
      .send({
        institutionCode: await institutionCode(fixture.schoolAId),
        username: studentUsername,
        password: 'student-pass-1',
      })
      .expect(201);
  });

  it('links an existing staff account without changing its password or name', async () => {
    const cookieA = await login(fixture.adminAEmail, 'school-a-password-1');
    const cookieB = await login(fixture.adminBEmail, 'school-b-password-1');
    const email = `teacher-${randomUUID()}@example.test`;
    await request(app.getHttpServer())
      .post(`/institutions/${fixture.schoolBId}/teachers`)
      .set('Cookie', cookieB)
      .send({
        email,
        fullName: 'Original Name',
        password: 'original-teacher-password-1',
      })
      .expect(201);
    const linked = await request(app.getHttpServer())
      .post(`/institutions/${fixture.schoolAId}/teachers`)
      .set('Cookie', cookieA)
      .send({
        email,
        fullName: 'Ignored Name',
        password: 'different-teacher-password-1',
      })
      .expect(201);
    expect(responseObject(linked)['linkedExistingUser']).toBe(true);
    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login/staff')
      .send({ email, password: 'original-teacher-password-1' })
      .expect(201);
    expect(
      objectValue(responseObject(loginResponse)['user'])?.['fullName'],
    ).toBe('Original Name');
    await request(app.getHttpServer())
      .post(`/institutions/${fixture.schoolAId}/teachers`)
      .set('Cookie', cookieA)
      .send({
        email,
        fullName: 'Duplicate',
        password: 'different-teacher-password-1',
      })
      .expect(409);
  });

  it('revokes a student session when its role is removed, even for a platform admin', async () => {
    const schoolCookie = await login(
      fixture.adminAEmail,
      'school-a-password-1',
    );
    const username = `dual-role-${randomUUID().slice(0, 8)}`;
    const created = await request(app.getHttpServer())
      .post(`/institutions/${fixture.schoolAId}/students`)
      .set('Cookie', schoolCookie)
      .send({
        fullName: 'Dual Role Student',
        username,
        password: 'dual-role-password-1',
      })
      .expect(201);
    const student = responseObject(created);
    const userId = student['userId'];
    const membershipId = student['membershipId'];
    if (typeof userId !== 'string' || typeof membershipId !== 'string') {
      throw new Error('Student creation response omitted its identifiers.');
    }

    // Direct SQL here prepares a dual-role identity and revokes its student role for this auth regression.
    await database().query(
      'UPDATE public.users SET is_platform_admin = true WHERE id = $1',
      [userId],
    );
    const studentCookie = await studentLogin(
      await institutionCode(fixture.schoolAId),
      username,
      'dual-role-password-1',
    );
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', studentCookie)
      .expect(200);

    await database().query(
      `DELETE FROM public.membership_roles
       WHERE institution_id = $1 AND membership_id = $2 AND role = 'student'`,
      [fixture.schoolAId, membershipId],
    );
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', studentCookie)
      .expect(401);
  });

  it('denies anonymous, student, teacher, and platform-admin access to school admin routes', async () => {
    await request(app.getHttpServer())
      .get(`/institutions/${fixture.schoolAId}/students`)
      .expect(401);
    const platformCookie = await login(
      fixture.platformEmail,
      fixture.platformPassword,
    );
    await request(app.getHttpServer())
      .get(`/institutions/${fixture.schoolAId}/students`)
      .set('Cookie', platformCookie)
      .expect(403);
    await request(app.getHttpServer())
      .get('/platform/institutions')
      .set('Cookie', await login(fixture.adminAEmail, 'school-a-password-1'))
      .expect(403);

    const schoolCookie = await login(
      fixture.adminAEmail,
      'school-a-password-1',
    );
    const teacherEmail = `role-teacher-${randomUUID()}@example.test`;
    await request(app.getHttpServer())
      .post(`/institutions/${fixture.schoolAId}/teachers`)
      .set('Cookie', schoolCookie)
      .send({
        email: teacherEmail,
        fullName: 'Role Test Teacher',
        password: 'role-teacher-password-1',
      })
      .expect(201);
    await request(app.getHttpServer())
      .get(`/institutions/${fixture.schoolAId}/students`)
      .set('Cookie', await login(teacherEmail, 'role-teacher-password-1'))
      .expect(403);

    const username = `role-student-${randomUUID().slice(0, 8)}`;
    await request(app.getHttpServer())
      .post(`/institutions/${fixture.schoolAId}/students`)
      .set('Cookie', schoolCookie)
      .send({
        fullName: 'Role Test Student',
        username,
        password: 'student-role-password-1',
      })
      .expect(201);
    await request(app.getHttpServer())
      .get(`/institutions/${fixture.schoolAId}/students`)
      .set(
        'Cookie',
        await studentLogin(
          await institutionCode(fixture.schoolAId),
          username,
          'student-role-password-1',
        ),
      )
      .expect(403);
  });
});

async function studentLogin(
  institutionCode: string,
  username: string,
  password: string,
) {
  const response = await request(app.getHttpServer())
    .post('/auth/login/student')
    .send({ institutionCode, username, password })
    .expect(201);
  return response.headers['set-cookie'][0].split(';', 1)[0] ?? '';
}

async function institutionCode(institutionId: string): Promise<string> {
  const result = await database().query<{ slug: string }>(
    'SELECT slug FROM public.institutions WHERE id = $1',
    [institutionId],
  );
  return result.rows[0]?.slug ?? '';
}
// SQL directo aquí prepara y limpia fixtures para verificar los flujos HTTP de administración.
