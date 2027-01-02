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
import { validateTestDatabaseUrl } from './test-database-url.js';

const passwordOptions: HashOptions = {
  type: 2 as const,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

const defaultPassword = 'accounts-default-password-1';

interface Fixture {
  schoolAId: string;
  schoolBId: string;
  schoolCId: string;
  schoolDId: string;
  schoolSuspendedId: string;
  codeA: string;
  codeB: string;
  platformAdminId: string;
  adminAId: string;
  adminBId: string;
  teacherAId: string;
  multiStaffId: string;
  changeStudentId: string;
  changeStaffId: string;
  resettableStudentId: string;
  emailStudentId: string;
  platformStudentId: string;
  multiSchoolStudentId: string;
  resettableStaffId: string;
  platformEmail: string;
  adminAEmail: string;
  adminBEmail: string;
  teacherAEmail: string;
  multiStaffEmail: string;
  changeStaffEmail: string;
  emailStudentEmail: string;
  resettableStaffEmail: string;
  changeStudentUsername: string;
  resettableStudentUsername: string;
  emailStudentUsername: string;
  platformStudentUsername: string;
  multiSchoolAUsername: string;
  multiSchoolBUsername: string;
  multiStaffMembershipA: string;
  multiStaffMembershipB: string;
  changeStudentMembershipId: string;
  resettableStudentMembershipId: string;
  emailStudentMembershipId: string;
  platformStudentMembershipId: string;
  multiSchoolMembershipA: string;
  multiSchoolMembershipB: string;
  teacherAMembershipId: string;
  allUserIds: string[];
}

let client: Client | undefined;
let app: INestApplication<App>;
let fixture: Fixture;

function database(): Client {
  if (!client) {
    throw new Error('The accounts e2e PostgreSQL client is not connected.');
  }
  return client;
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

function responseUser(response: request.Response): Record<string, unknown> {
  const user = objectValue(responseObject(response)['user']);
  if (!user) throw new Error('Expected a user in the response body.');
  return user;
}

function cookieHeader(response: request.Response): string {
  const cookie = response.headers['set-cookie']?.[0];
  if (!cookie) throw new Error('Expected a session cookie.');
  return cookie.split(';', 1)[0] ?? '';
}

async function addUser(
  fullName: string,
  email: string | null,
  passwordHash: string,
  isPlatformAdmin = false,
): Promise<string> {
  const id = randomUUID();
  await database().query(
    `INSERT INTO public.users (id, full_name, email, password_hash, is_platform_admin)
     VALUES ($1, $2, $3, $4, $5)`,
    [id, fullName, email, passwordHash, isPlatformAdmin],
  );
  return id;
}

async function addInstitution(
  name: string,
  slug: string,
  status = 'active',
): Promise<string> {
  const id = randomUUID();
  await database().query(
    'INSERT INTO public.institutions (id, name, slug, status) VALUES ($1, $2, $3, $4)',
    [id, name, slug, status],
  );
  return id;
}

async function addMembership(
  institutionId: string,
  userId: string,
  roles: string[],
  options: { username?: string; status?: string } = {},
): Promise<string> {
  const id = randomUUID();
  await database().query(
    `INSERT INTO public.memberships (id, institution_id, user_id, username, status)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      id,
      institutionId,
      userId,
      options.username ?? null,
      options.status ?? 'active',
    ],
  );
  for (const role of roles) {
    await database().query(
      `INSERT INTO public.membership_roles (institution_id, membership_id, role)
       VALUES ($1, $2, $3)`,
      [institutionId, id, role],
    );
  }
  return id;
}

async function loginStaffResponse(
  email: string,
  password: string,
): Promise<request.Response> {
  return request(app.getHttpServer())
    .post('/auth/login/staff')
    .send({ email, password })
    .expect(201);
}

async function loginStaffCookie(
  email: string,
  password: string,
): Promise<string> {
  return cookieHeader(await loginStaffResponse(email, password));
}

async function loginStudentResponse(
  institutionCode: string,
  username: string,
  password: string,
): Promise<request.Response> {
  return request(app.getHttpServer())
    .post('/auth/login/student')
    .send({ institutionCode, username, password })
    .expect(201);
}

async function loginStudentCookie(
  institutionCode: string,
  username: string,
  password: string,
): Promise<string> {
  return cookieHeader(
    await loginStudentResponse(institutionCode, username, password),
  );
}

describe('Accounts and session data (PostgreSQL e2e)', () => {
  beforeAll(async () => {
    const connectionString = validateTestDatabaseUrl(
      process.env['TEST_DATABASE_URL'],
    );
    const url = new URL(connectionString);
    if (
      url.hostname !== 'localhost' ||
      url.port !== '5432' ||
      decodeURIComponent(url.pathname.slice(1)) !== 'ely_test' ||
      process.env['DATABASE_URL'] !== connectionString
    ) {
      throw new Error(
        'Accounts e2e tests require matching DATABASE_URL and TEST_DATABASE_URL on localhost:5432/ely_test.',
      );
    }
    client = new Client({ connectionString });
    await client.connect();

    const suffix = randomUUID().slice(0, 8);
    const codeA = `accounts-a-${suffix}`;
    const codeB = `accounts-b-${suffix}`;
    const codeC = `accounts-c-${suffix}`;
    const codeD = `accounts-d-${suffix}`;
    const codeSuspended = `accounts-suspended-${suffix}`;
    const schoolAId = await addInstitution('Accounts School A', codeA);
    const schoolBId = await addInstitution('Accounts School B', codeB);
    const schoolCId = await addInstitution('Accounts School C', codeC);
    const schoolDId = await addInstitution('Accounts School D', codeD);
    const schoolSuspendedId = await addInstitution(
      'Accounts Suspended School',
      codeSuspended,
      'suspended',
    );

    const passwordHash = await argon2.hash(defaultPassword, passwordOptions);
    const platformEmail = `accounts-platform-${suffix}@example.test`;
    const adminAEmail = `accounts-admin-a-${suffix}@example.test`;
    const adminBEmail = `accounts-admin-b-${suffix}@example.test`;
    const teacherAEmail = `accounts-teacher-a-${suffix}@example.test`;
    const multiStaffEmail = `accounts-multi-staff-${suffix}@example.test`;
    const changeStaffEmail = `accounts-change-staff-${suffix}@example.test`;
    const emailStudentEmail = `accounts-email-student-${suffix}@example.test`;
    const resettableStaffEmail = `accounts-resettable-staff-${suffix}@example.test`;

    const platformAdminId = await addUser(
      'Accounts Platform Admin',
      platformEmail,
      passwordHash,
      true,
    );
    const adminAId = await addUser(
      'Accounts Admin A',
      adminAEmail,
      passwordHash,
    );
    const adminBId = await addUser(
      'Accounts Admin B',
      adminBEmail,
      passwordHash,
    );
    const teacherAId = await addUser(
      'Accounts Teacher A',
      teacherAEmail,
      passwordHash,
    );
    const multiStaffId = await addUser(
      'Accounts Multi Staff',
      multiStaffEmail,
      passwordHash,
    );
    const changeStudentId = await addUser(
      'Accounts Change Student',
      null,
      passwordHash,
    );
    const changeStaffId = await addUser(
      'Accounts Change Staff',
      changeStaffEmail,
      passwordHash,
    );
    const resettableStudentId = await addUser(
      'Accounts Resettable Student',
      null,
      passwordHash,
    );
    const emailStudentId = await addUser(
      'Accounts Email Student',
      emailStudentEmail,
      passwordHash,
    );
    const platformStudentId = await addUser(
      'Accounts Platform Student',
      null,
      passwordHash,
      true,
    );
    const multiSchoolStudentId = await addUser(
      'Accounts Multi School Student',
      null,
      passwordHash,
    );
    const resettableStaffId = await addUser(
      'Accounts Resettable Staff',
      resettableStaffEmail,
      passwordHash,
    );

    await addMembership(schoolAId, adminAId, ['admin']);
    await addMembership(schoolBId, adminBId, ['admin']);
    const teacherAMembershipId = await addMembership(schoolAId, teacherAId, [
      'teacher',
    ]);
    await addMembership(schoolAId, changeStaffId, ['teacher']);
    await addMembership(schoolAId, resettableStaffId, ['teacher']);

    const multiStaffMembershipA = await addMembership(schoolAId, multiStaffId, [
      'admin',
      'teacher',
      'student',
    ]);
    const multiStaffMembershipB = await addMembership(schoolBId, multiStaffId, [
      'teacher',
    ]);
    await addMembership(schoolCId, multiStaffId, ['admin'], {
      status: 'suspended',
    });
    await addMembership(schoolDId, multiStaffId, ['student']);
    await addMembership(schoolSuspendedId, multiStaffId, ['admin']);

    const changeStudentUsername = `change.${suffix}`;
    const changeStudentMembershipId = await addMembership(
      schoolAId,
      changeStudentId,
      ['student'],
      { username: changeStudentUsername },
    );
    const resettableStudentUsername = `resettable.${suffix}`;
    const resettableStudentMembershipId = await addMembership(
      schoolAId,
      resettableStudentId,
      ['student'],
      { username: resettableStudentUsername },
    );
    const emailStudentUsername = `email.${suffix}`;
    const emailStudentMembershipId = await addMembership(
      schoolAId,
      emailStudentId,
      ['student'],
      { username: emailStudentUsername },
    );
    const platformStudentUsername = `platform-student.${suffix}`;
    const platformStudentMembershipId = await addMembership(
      schoolAId,
      platformStudentId,
      ['student'],
      { username: platformStudentUsername },
    );
    const multiSchoolAUsername = `multi-a.${suffix}`;
    const multiSchoolBUsername = `multi-b.${suffix}`;
    const multiSchoolMembershipA = await addMembership(
      schoolAId,
      multiSchoolStudentId,
      ['student'],
      { username: multiSchoolAUsername },
    );
    const multiSchoolMembershipB = await addMembership(
      schoolBId,
      multiSchoolStudentId,
      ['student'],
      { username: multiSchoolBUsername },
    );

    fixture = {
      schoolAId,
      schoolBId,
      schoolCId,
      schoolDId,
      schoolSuspendedId,
      codeA,
      codeB,
      platformAdminId,
      adminAId,
      adminBId,
      teacherAId,
      multiStaffId,
      changeStudentId,
      changeStaffId,
      resettableStudentId,
      emailStudentId,
      platformStudentId,
      multiSchoolStudentId,
      resettableStaffId,
      platformEmail,
      adminAEmail,
      adminBEmail,
      teacherAEmail,
      multiStaffEmail,
      changeStaffEmail,
      emailStudentEmail,
      resettableStaffEmail,
      changeStudentUsername,
      resettableStudentUsername,
      emailStudentUsername,
      platformStudentUsername,
      multiSchoolAUsername,
      multiSchoolBUsername,
      multiStaffMembershipA,
      multiStaffMembershipB,
      changeStudentMembershipId,
      resettableStudentMembershipId,
      emailStudentMembershipId,
      platformStudentMembershipId,
      multiSchoolMembershipA,
      multiSchoolMembershipB,
      teacherAMembershipId,
      allUserIds: [
        platformAdminId,
        adminAId,
        adminBId,
        teacherAId,
        multiStaffId,
        changeStudentId,
        changeStaffId,
        resettableStudentId,
        emailStudentId,
        platformStudentId,
        multiSchoolStudentId,
        resettableStaffId,
      ],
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
        const institutionIds = [
          fixture.schoolAId,
          fixture.schoolBId,
          fixture.schoolCId,
          fixture.schoolDId,
          fixture.schoolSuspendedId,
        ];
        await database().query(
          'DELETE FROM public.sessions WHERE user_id = ANY($1::uuid[])',
          [fixture.allUserIds],
        );
        await database().query(
          'DELETE FROM public.memberships WHERE institution_id = ANY($1::uuid[])',
          [institutionIds],
        );
        await database().query(
          'DELETE FROM public.users WHERE id = ANY($1::uuid[])',
          [fixture.allUserIds],
        );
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

  it('serves the same session payload from login and auth/me with school data', async () => {
    const staffLogin = await loginStaffResponse(
      fixture.multiStaffEmail,
      defaultPassword,
    );
    const expectedStaff = {
      id: fixture.multiStaffId,
      email: fixture.multiStaffEmail,
      fullName: 'Accounts Multi Staff',
      type: 'staff',
      isPlatformAdmin: false,
      institutions: [
        {
          id: fixture.schoolAId,
          name: 'Accounts School A',
          code: fixture.codeA,
          membershipId: fixture.multiStaffMembershipA,
          roles: ['admin', 'teacher'],
        },
        {
          id: fixture.schoolBId,
          name: 'Accounts School B',
          code: fixture.codeB,
          membershipId: fixture.multiStaffMembershipB,
          roles: ['teacher'],
        },
      ],
    };
    expect(responseUser(staffLogin)).toEqual(expectedStaff);
    const staffMe = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookieHeader(staffLogin))
      .expect(200);
    expect(responseUser(staffMe)).toEqual(expectedStaff);

    const platformLogin = await loginStaffResponse(
      fixture.platformEmail,
      defaultPassword,
    );
    expect(responseUser(platformLogin)).toEqual({
      id: fixture.platformAdminId,
      email: fixture.platformEmail,
      fullName: 'Accounts Platform Admin',
      type: 'staff',
      isPlatformAdmin: true,
      institutions: [],
    });

    const studentLogin = await loginStudentResponse(
      fixture.codeA,
      fixture.changeStudentUsername,
      defaultPassword,
    );
    const expectedStudent = {
      id: fixture.changeStudentId,
      email: null,
      fullName: 'Accounts Change Student',
      type: 'student',
      isPlatformAdmin: false,
      institution: {
        id: fixture.schoolAId,
        name: 'Accounts School A',
        code: fixture.codeA,
        membershipId: fixture.changeStudentMembershipId,
      },
    };
    expect(responseUser(studentLogin)).toEqual(expectedStudent);
    expect(responseUser(studentLogin)).not.toHaveProperty('institutions');
    const studentMe = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookieHeader(studentLogin))
      .expect(200);
    expect(responseUser(studentMe)).toEqual(expectedStudent);
  });

  it('rejects NUL bytes in request bodies and query values with 400', async () => {
    await request(app.getHttpServer())
      .post('/auth/login/staff')
      .send({
        email: fixture.adminAEmail,
        password: `${defaultPassword}\u0000`,
      })
      .expect(400);
    const adminCookie = await loginStaffCookie(
      fixture.adminAEmail,
      defaultPassword,
    );
    await request(app.getHttpServer())
      .get(`/institutions/${fixture.schoolAId}/students?check=bad%00`)
      .set('Cookie', adminCookie)
      .expect(400);
    await request(app.getHttpServer())
      .get(`/institutions/${fixture.schoolAId}/students?check=ok&check=bad%00`)
      .set('Cookie', adminCookie)
      .expect(400);
  });

  it('changes a student password without trimming it, keeps the current session and revokes the others', async () => {
    const first = await loginStudentResponse(
      fixture.codeA,
      fixture.changeStudentUsername,
      defaultPassword,
    );
    const firstCookie = cookieHeader(first);
    const secondCookie = await loginStudentCookie(
      fixture.codeA,
      fixture.changeStudentUsername,
      defaultPassword,
    );
    const thirdCookie = await loginStudentCookie(
      fixture.codeA,
      fixture.changeStudentUsername,
      defaultPassword,
    );

    await request(app.getHttpServer())
      .post('/auth/password')
      .send({ currentPassword: defaultPassword, newPassword: '12345678' })
      .expect(401);
    await request(app.getHttpServer())
      .post('/auth/password')
      .set('Cookie', firstCookie)
      .send({ currentPassword: defaultPassword, newPassword: '1234567' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/auth/password')
      .set('Cookie', firstCookie)
      .send({
        currentPassword: 'wrong-password',
        newPassword: '  123456  ',
      })
      .expect(400);
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', secondCookie)
      .expect(200);

    const newPassword = '  123456  ';
    await request(app.getHttpServer())
      .post('/auth/password')
      .set('Cookie', firstCookie)
      .send({ currentPassword: defaultPassword, newPassword })
      .expect(204);
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', firstCookie)
      .expect(200);
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', secondCookie)
      .expect(401);
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', thirdCookie)
      .expect(401);
    await request(app.getHttpServer())
      .post('/auth/login/student')
      .send({
        institutionCode: fixture.codeA,
        username: fixture.changeStudentUsername,
        password: defaultPassword,
      })
      .expect(401);
    await loginStudentResponse(
      fixture.codeA,
      fixture.changeStudentUsername,
      newPassword,
    );
    await request(app.getHttpServer())
      .post('/auth/login/student')
      .send({
        institutionCode: fixture.codeA,
        username: fixture.changeStudentUsername,
        password: newPassword.trim(),
      })
      .expect(401);
    const remaining = await database().query<{ count: string }>(
      'SELECT count(*) AS count FROM public.sessions WHERE user_id = $1',
      [fixture.changeStudentId],
    );
    expect(Number(remaining.rows[0]?.count)).toBe(2);
  });

  it('requires at least 12 characters for staff password changes and revokes other sessions', async () => {
    const firstCookie = await loginStaffCookie(
      fixture.changeStaffEmail,
      defaultPassword,
    );
    const secondCookie = await loginStaffCookie(
      fixture.changeStaffEmail,
      defaultPassword,
    );
    await request(app.getHttpServer())
      .post('/auth/password')
      .set('Cookie', firstCookie)
      .send({ currentPassword: defaultPassword, newPassword: 'abcdefghijk' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/auth/password')
      .set('Cookie', firstCookie)
      .send({
        currentPassword: defaultPassword,
        newPassword: 'x'.repeat(129),
      })
      .expect(400);
    await request(app.getHttpServer())
      .post('/auth/password')
      .set('Cookie', firstCookie)
      .send({ currentPassword: 'wrong-password', newPassword: 'abcdefghijkl' })
      .expect(400);

    const newPassword = 'abcdefghijkl';
    await request(app.getHttpServer())
      .post('/auth/password')
      .set('Cookie', firstCookie)
      .send({ currentPassword: defaultPassword, newPassword })
      .expect(204);
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', firstCookie)
      .expect(200);
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', secondCookie)
      .expect(401);
    await request(app.getHttpServer())
      .post('/auth/login/staff')
      .send({ email: fixture.changeStaffEmail, password: defaultPassword })
      .expect(401);
    await loginStaffResponse(fixture.changeStaffEmail, newPassword);
  });

  it('lets a school admin reset a student password and revokes all of the student sessions', async () => {
    const adminCookie = await loginStaffCookie(
      fixture.adminAEmail,
      defaultPassword,
    );
    const firstCookie = await loginStudentCookie(
      fixture.codeA,
      fixture.resettableStudentUsername,
      defaultPassword,
    );
    const secondCookie = await loginStudentCookie(
      fixture.codeA,
      fixture.resettableStudentUsername,
      defaultPassword,
    );
    const newPassword = 'reset-student-password-1';
    await request(app.getHttpServer())
      .post(
        `/institutions/${fixture.schoolAId}/students/${fixture.resettableStudentMembershipId}/password`,
      )
      .set('Cookie', adminCookie)
      .send({ newPassword })
      .expect(204);
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', firstCookie)
      .expect(401);
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', secondCookie)
      .expect(401);
    await request(app.getHttpServer())
      .post('/auth/login/student')
      .send({
        institutionCode: fixture.codeA,
        username: fixture.resettableStudentUsername,
        password: defaultPassword,
      })
      .expect(401);
    await loginStudentResponse(
      fixture.codeA,
      fixture.resettableStudentUsername,
      newPassword,
    );
  });

  it('returns 404 when the student membership is absent, from another school, or not a student', async () => {
    const adminCookie = await loginStaffCookie(
      fixture.adminAEmail,
      defaultPassword,
    );
    const body = { newPassword: 'missing-student-password-1' };
    for (const membershipId of [
      fixture.multiSchoolMembershipB,
      fixture.teacherAMembershipId,
      randomUUID(),
    ]) {
      await request(app.getHttpServer())
        .post(
          `/institutions/${fixture.schoolAId}/students/${membershipId}/password`,
        )
        .set('Cookie', adminCookie)
        .send(body)
        .expect(404);
    }
  });

  it('returns 409 without changes when the student account cannot be reset by a school', async () => {
    const adminCookie = await loginStaffCookie(
      fixture.adminAEmail,
      defaultPassword,
    );
    const targets = [
      {
        userId: fixture.emailStudentId,
        username: fixture.emailStudentUsername,
        membershipId: fixture.emailStudentMembershipId,
      },
      {
        userId: fixture.platformStudentId,
        username: fixture.platformStudentUsername,
        membershipId: fixture.platformStudentMembershipId,
      },
      {
        userId: fixture.multiSchoolStudentId,
        username: fixture.multiSchoolAUsername,
        membershipId: fixture.multiSchoolMembershipA,
      },
    ];
    for (const target of targets) {
      const cookie = await loginStudentCookie(
        fixture.codeA,
        target.username,
        defaultPassword,
      );
      await request(app.getHttpServer())
        .post(
          `/institutions/${fixture.schoolAId}/students/${target.membershipId}/password`,
        )
        .set('Cookie', adminCookie)
        .send({ newPassword: 'conflicted-student-password-1' })
        .expect(409);
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', cookie)
        .expect(200);
      await loginStudentResponse(
        fixture.codeA,
        target.username,
        defaultPassword,
      );
    }
  });

  it('restricts student password resets to administrators of the same school', async () => {
    const path = `/institutions/${fixture.schoolAId}/students/${fixture.multiSchoolMembershipA}/password`;
    const body = { newPassword: 'forbidden-student-password-1' };
    await request(app.getHttpServer()).post(path).send(body).expect(401);
    await request(app.getHttpServer())
      .post(path)
      .set(
        'Cookie',
        await loginStaffCookie(fixture.teacherAEmail, defaultPassword),
      )
      .send(body)
      .expect(403);
    await request(app.getHttpServer())
      .post(path)
      .set(
        'Cookie',
        await loginStudentCookie(
          fixture.codeA,
          fixture.multiSchoolAUsername,
          defaultPassword,
        ),
      )
      .send(body)
      .expect(403);
    await request(app.getHttpServer())
      .post(path)
      .set(
        'Cookie',
        await loginStaffCookie(fixture.adminBEmail, defaultPassword),
      )
      .send(body)
      .expect(403);
    await request(app.getHttpServer())
      .post(path)
      .set(
        'Cookie',
        await loginStaffCookie(fixture.platformEmail, defaultPassword),
      )
      .send(body)
      .expect(403);
  });

  it('lets a platform admin reset staff by lowercased email and revokes every session', async () => {
    const platformCookie = await loginStaffCookie(
      fixture.platformEmail,
      defaultPassword,
    );
    const firstCookie = await loginStaffCookie(
      fixture.resettableStaffEmail,
      defaultPassword,
    );
    const secondCookie = await loginStaffCookie(
      fixture.resettableStaffEmail,
      defaultPassword,
    );
    const upperEmail = fixture.resettableStaffEmail.toUpperCase();
    await request(app.getHttpServer())
      .post('/platform/staff/password')
      .set('Cookie', platformCookie)
      .send({ email: upperEmail, newPassword: 'elevenchars' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/platform/staff/password')
      .set('Cookie', platformCookie)
      .send({ email: upperEmail, newPassword: 'x'.repeat(129) })
      .expect(400);
    const newPassword = 'platform-reset-staff-1';
    await request(app.getHttpServer())
      .post('/platform/staff/password')
      .set('Cookie', platformCookie)
      .send({ email: upperEmail, newPassword })
      .expect(204);
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', firstCookie)
      .expect(401);
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', secondCookie)
      .expect(401);
    const sessions = await database().query<{ count: string }>(
      'SELECT count(*) AS count FROM public.sessions WHERE user_id = $1',
      [fixture.resettableStaffId],
    );
    expect(Number(sessions.rows[0]?.count)).toBe(0);
    await request(app.getHttpServer())
      .post('/auth/login/staff')
      .send({ email: fixture.resettableStaffEmail, password: defaultPassword })
      .expect(401);
    await loginStaffResponse(fixture.resettableStaffEmail, newPassword);
  });

  it('returns 404 when resetting staff for an unknown email', async () => {
    await request(app.getHttpServer())
      .post('/platform/staff/password')
      .set(
        'Cookie',
        await loginStaffCookie(fixture.platformEmail, defaultPassword),
      )
      .send({
        email: `unknown-${randomUUID()}@example.test`,
        newPassword: 'unknown-staff-password-1',
      })
      .expect(404);
  });

  it('returns 409 without changes when the target staff account is a platform admin', async () => {
    const platformCookie = await loginStaffCookie(
      fixture.platformEmail,
      defaultPassword,
    );
    const before = await database().query<{ password_hash: string }>(
      'SELECT password_hash FROM public.users WHERE id = $1',
      [fixture.platformAdminId],
    );
    const sessionsBefore = await database().query<{ count: string }>(
      'SELECT count(*) AS count FROM public.sessions WHERE user_id = $1',
      [fixture.platformAdminId],
    );
    await request(app.getHttpServer())
      .post('/platform/staff/password')
      .set('Cookie', platformCookie)
      .send({
        email: fixture.platformEmail.toUpperCase(),
        newPassword: 'conflicted-platform-password-1',
      })
      .expect(409);
    const after = await database().query<{ password_hash: string }>(
      'SELECT password_hash FROM public.users WHERE id = $1',
      [fixture.platformAdminId],
    );
    const sessionsAfter = await database().query<{ count: string }>(
      'SELECT count(*) AS count FROM public.sessions WHERE user_id = $1',
      [fixture.platformAdminId],
    );
    expect(after.rows[0]?.password_hash).toBe(before.rows[0]?.password_hash);
    expect(Number(sessionsAfter.rows[0]?.count)).toBe(
      Number(sessionsBefore.rows[0]?.count),
    );
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', platformCookie)
      .expect(200);
  });

  it('restricts staff password resets to platform administrators', async () => {
    const body = {
      email: fixture.resettableStaffEmail,
      newPassword: 'forbidden-staff-password-1',
    };
    await request(app.getHttpServer())
      .post('/platform/staff/password')
      .send(body)
      .expect(401);
    await request(app.getHttpServer())
      .post('/platform/staff/password')
      .set(
        'Cookie',
        await loginStaffCookie(fixture.adminAEmail, defaultPassword),
      )
      .send(body)
      .expect(403);
    await request(app.getHttpServer())
      .post('/platform/staff/password')
      .set(
        'Cookie',
        await loginStaffCookie(fixture.teacherAEmail, defaultPassword),
      )
      .send(body)
      .expect(403);
    await request(app.getHttpServer())
      .post('/platform/staff/password')
      .set(
        'Cookie',
        await loginStudentCookie(
          fixture.codeA,
          fixture.multiSchoolAUsername,
          defaultPassword,
        ),
      )
      .send(body)
      .expect(403);
  });
});
