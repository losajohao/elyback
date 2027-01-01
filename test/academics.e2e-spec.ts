import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { Client } from 'pg';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureHttpApplication } from '../src/http-application.js';
import { validateTestDatabaseUrl } from './test-database-url.js';

// Direct SQL is limited to fixture setup, cleanup, and database constraint checks.
const passwordOptions = {
  type: 2 as const,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};
let client: Client;
let app: INestApplication<App>;
let schoolA: string;
let schoolB: string;
let teacherA: string;
let teacherB: string;
let studentMembership: string;
let cookieAdminA: string;
let cookieAdminB: string;
let cookieTeacherA: string;
let cookieTeacherB: string;
let cookieStudent: string;

async function addUser(name: string, email: string, password: string) {
  const id = randomUUID();
  await client.query(
    'INSERT INTO public.users (id, full_name, email, password_hash) VALUES ($1,$2,$3,$4)',
    [id, name, email, await argon2.hash(password, passwordOptions)],
  );
  return id;
}

async function addMembership(
  institutionId: string,
  userId: string,
  role: string,
  username?: string,
) {
  const id = randomUUID();
  await client.query(
    'INSERT INTO public.memberships (id,institution_id,user_id,username) VALUES ($1,$2,$3,$4)',
    [id, institutionId, userId, username ?? null],
  );
  await client.query(
    'INSERT INTO public.membership_roles (institution_id,membership_id,role) VALUES ($1,$2,$3)',
    [institutionId, id, role],
  );
  return id;
}

async function addInstitution(name: string, slug: string) {
  const id = randomUUID();
  await client.query(
    'INSERT INTO public.institutions (id,name,slug) VALUES ($1,$2,$3)',
    [id, name, slug],
  );
  return id;
}

async function login(path: string, credentials: Record<string, string>) {
  const response = await request(app.getHttpServer())
    .post(path)
    .send(credentials)
    .expect(201);
  return response.headers['set-cookie'][0].split(';', 1)[0] ?? '';
}

function body(response: request.Response): Record<string, unknown> {
  const value: unknown = JSON.parse(response.text);
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Expected an object response body.');
  }
  return value as Record<string, unknown>;
}

function field(value: Record<string, unknown>, name: string): string {
  const result = value[name];
  if (typeof result !== 'string')
    throw new Error(`Expected string field ${name}.`);
  return result;
}

function responseArray<T>(response: request.Response): T[] {
  const value: unknown = JSON.parse(response.text);
  if (!Array.isArray(value))
    throw new Error('Expected an array response body.');
  return value as T[];
}

describe('Academic organization (PostgreSQL e2e)', () => {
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
        'Academic e2e tests require matching DATABASE_URL and TEST_DATABASE_URL on localhost:5432/ely_test.',
      );
    }
    client = new Client({ connectionString });
    await client.connect();
    const suffix = randomUUID().slice(0, 8);
    schoolA = await addInstitution('Academic School A', `academic-a-${suffix}`);
    schoolB = await addInstitution('Academic School B', `academic-b-${suffix}`);
    const password = 'academic-password-123';
    const adminAUser = await addUser(
      'Academic Admin A',
      `academic-admin-a-${suffix}@example.test`,
      password,
    );
    const adminBUser = await addUser(
      'Academic Admin B',
      `academic-admin-b-${suffix}@example.test`,
      password,
    );
    const teacherAUser = await addUser(
      'Academic Teacher A',
      `academic-teacher-a-${suffix}@example.test`,
      password,
    );
    const teacherBUser = await addUser(
      'Academic Teacher B',
      `academic-teacher-b-${suffix}@example.test`,
      password,
    );
    await addMembership(schoolA, adminAUser, 'admin');
    await addMembership(schoolB, adminBUser, 'admin');
    teacherA = await addMembership(schoolA, teacherAUser, 'teacher');
    await client.query(
      'INSERT INTO public.membership_roles (institution_id,membership_id,role) VALUES ($1,$2,$3)',
      [schoolA, teacherA, 'student'],
    );
    teacherB = await addMembership(schoolA, teacherBUser, 'teacher');
    const testingModule: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = testingModule.createNestApplication();
    configureHttpApplication(app);
    await app.init();
    const suffixEmail = suffix;
    cookieAdminA = await login('/auth/login/staff', {
      email: `academic-admin-a-${suffixEmail}@example.test`,
      password,
    });
    cookieAdminB = await login('/auth/login/staff', {
      email: `academic-admin-b-${suffixEmail}@example.test`,
      password,
    });
    cookieTeacherA = await login('/auth/login/staff', {
      email: `academic-teacher-a-${suffixEmail}@example.test`,
      password,
    });
    cookieTeacherB = await login('/auth/login/staff', {
      email: `academic-teacher-b-${suffixEmail}@example.test`,
      password,
    });
  });

  afterAll(async () => {
    try {
      if (client && schoolA && schoolB) {
        const ids = [schoolA, schoolB];
        const users = await client.query<{ id: string }>(
          'SELECT user_id AS id FROM public.memberships WHERE institution_id = ANY($1::uuid[])',
          [ids],
        );
        const userIds = users.rows.map((row) => row.id);
        await client.query(
          'DELETE FROM public.sessions WHERE user_id = ANY($1::uuid[])',
          [userIds],
        );
        await client.query(
          'DELETE FROM public.enrollments WHERE institution_id = ANY($1::uuid[])',
          [ids],
        );
        await client.query(
          'DELETE FROM public.teaching_assignments WHERE institution_id = ANY($1::uuid[])',
          [ids],
        );
        await client.query(
          'DELETE FROM public.sections WHERE institution_id = ANY($1::uuid[])',
          [ids],
        );
        await client.query(
          'DELETE FROM public.academic_years WHERE institution_id = ANY($1::uuid[])',
          [ids],
        );
        await client.query(
          'DELETE FROM public.grades WHERE institution_id = ANY($1::uuid[])',
          [ids],
        );
        await client.query(
          'DELETE FROM public.courses WHERE institution_id = ANY($1::uuid[])',
          [ids],
        );
        await client.query(
          'DELETE FROM public.memberships WHERE institution_id = ANY($1::uuid[])',
          [ids],
        );
        if (userIds.length)
          await client.query(
            'DELETE FROM public.users WHERE id = ANY($1::uuid[])',
            [userIds],
          );
        await client.query(
          'DELETE FROM public.institutions WHERE id = ANY($1::uuid[])',
          [ids],
        );
      }
    } finally {
      if (app) await app.close();
      if (client) await client.end();
    }
  });

  it('creates the academic structure and returns teacher and student views', async () => {
    const base = `/institutions/${schoolA}`;
    const year = body(
      await request(app.getHttpServer())
        .post(`${base}/academic-years`)
        .set('Cookie', cookieAdminA)
        .send({ year: 2027 })
        .expect(201),
    );
    const grade = body(
      await request(app.getHttpServer())
        .post(`${base}/grades`)
        .set('Cookie', cookieAdminA)
        .send({ name: 'Grade 1', position: 1 })
        .expect(201),
    );
    const course = body(
      await request(app.getHttpServer())
        .post(`${base}/courses`)
        .set('Cookie', cookieAdminA)
        .send({ name: 'Mathematics' })
        .expect(201),
    );
    const section = body(
      await request(app.getHttpServer())
        .post(`${base}/sections`)
        .set('Cookie', cookieAdminA)
        .send({ academicYearId: year['id'], gradeId: grade['id'], name: 'A' })
        .expect(201),
    );
    await request(app.getHttpServer())
      .post(`${base}/sections/${field(section, 'id')}/assignments`)
      .set('Cookie', cookieAdminA)
      .send({ courseId: course['id'], membershipId: teacherA })
      .expect(201);
    await request(app.getHttpServer())
      .post(`${base}/sections/${field(section, 'id')}/assignments`)
      .set('Cookie', cookieAdminA)
      .send({ courseId: course['id'], membershipId: teacherB })
      .expect(201);
    const studentPassword = 'academic-student-password';
    const studentResponse = await request(app.getHttpServer())
      .post(`${base}/students`)
      .set('Cookie', cookieAdminA)
      .send({
        fullName: 'Academic Student',
        username: `student-${randomUUID().slice(0, 8)}`,
        password: studentPassword,
      })
      .expect(201);
    studentMembership = field(body(studentResponse), 'membershipId');
    await request(app.getHttpServer())
      .post(`${base}/sections/${field(section, 'id')}/assignments`)
      .set('Cookie', cookieAdminA)
      .send({ courseId: field(course, 'id'), membershipId: studentMembership })
      .expect(404);
    await request(app.getHttpServer())
      .post(`${base}/sections/${field(section, 'id')}/enrollments`)
      .set('Cookie', cookieAdminA)
      .send({ membershipId: teacherB })
      .expect(404);
    const username = (
      await client.query<{ username: string }>(
        'SELECT username FROM public.memberships WHERE id=$1',
        [studentMembership],
      )
    ).rows[0]?.username;
    if (!username) throw new Error('Student fixture username was not found.');
    cookieStudent = await login('/auth/login/student', {
      institutionCode: (
        await client.query<{ code: string }>(
          'SELECT slug AS code FROM public.institutions WHERE id=$1',
          [schoolA],
        )
      ).rows[0].code,
      username,
      password: studentPassword,
    });
    await request(app.getHttpServer())
      .post(`${base}/sections/${field(section, 'id')}/enrollments`)
      .set('Cookie', cookieAdminA)
      .send({ membershipId: studentMembership })
      .expect(201);
    const teacherAssignments = await request(app.getHttpServer())
      .get(`${base}/teaching/assignments`)
      .set('Cookie', cookieTeacherA)
      .expect(200);
    const assignmentItems =
      responseArray<Record<string, unknown>>(teacherAssignments);
    expect(assignmentItems).toHaveLength(1);
    expect(assignmentItems[0]).toMatchObject({
      academicYear: { year: 2027 },
      grade: { name: 'Grade 1' },
      section: { name: 'A' },
      course: { name: 'Mathematics' },
    });
    const students = await request(app.getHttpServer())
      .get(`${base}/teaching/sections/${field(section, 'id')}/students`)
      .set('Cookie', cookieTeacherA)
      .expect(200);
    expect(responseArray(students)).toHaveLength(1);
    expect(students.text).not.toMatch(/password|hash|email/i);
    const enrollments = await request(app.getHttpServer())
      .get(`${base}/learning/enrollments`)
      .set('Cookie', cookieStudent)
      .expect(200);
    expect(
      responseArray<Record<string, unknown>>(enrollments)[0],
    ).toMatchObject({
      academicYear: { year: 2027 },
      section: { name: 'A' },
      courses: [{ name: 'Mathematics' }],
    });
  });

  it('enforces role, tenant, duplicate, and assignment visibility rules', async () => {
    const baseA = `/institutions/${schoolA}`;
    const baseB = `/institutions/${schoolB}`;
    await request(app.getHttpServer())
      .get(`${baseA}/academic-years`)
      .set('Cookie', cookieAdminB)
      .expect(403);
    await request(app.getHttpServer())
      .post(`${baseA}/academic-years`)
      .set('Cookie', cookieTeacherA)
      .send({ year: 2029 })
      .expect(403);
    await request(app.getHttpServer())
      .post(`${baseA}/courses`)
      .set('Cookie', cookieAdminA)
      .send({ name: 'No Unknown Fields', unexpected: true })
      .expect(400);
    await request(app.getHttpServer())
      .get(`${baseA}/learning/enrollments`)
      .set('Cookie', cookieTeacherA)
      .expect(403);
    await request(app.getHttpServer())
      .post(`${baseA}/academic-years`)
      .set('Cookie', cookieStudent)
      .send({ year: 2029 })
      .expect(403);
    const otherYear = body(
      await request(app.getHttpServer())
        .post(`${baseB}/academic-years`)
        .set('Cookie', cookieAdminB)
        .send({ year: 2028 })
        .expect(201),
    );
    const otherGrade = body(
      await request(app.getHttpServer())
        .post(`${baseB}/grades`)
        .set('Cookie', cookieAdminB)
        .send({ name: 'Other Grade', position: 1 })
        .expect(201),
    );
    await request(app.getHttpServer())
      .post(`${baseA}/sections`)
      .set('Cookie', cookieAdminA)
      .send({
        academicYearId: field(otherYear, 'id'),
        gradeId: field(otherGrade, 'id'),
        name: 'A',
      })
      .expect(404);
    await request(app.getHttpServer())
      .get(`${baseA}/teaching/sections/${randomUUID()}/students`)
      .set('Cookie', cookieTeacherB)
      .expect(404);
  });

  it('rejects duplicate sections and assignments but permits another teacher', async () => {
    const base = `/institutions/${schoolA}`;
    await request(app.getHttpServer())
      .post(`${base}/academic-years`)
      .set('Cookie', cookieAdminA)
      .send({ year: 2028 })
      .expect(201);
    const years = responseArray<{ id: string; year: number }>(
      await request(app.getHttpServer())
        .get(`${base}/academic-years`)
        .set('Cookie', cookieAdminA)
        .expect(200),
    );
    const grades = responseArray<{ id: string; name: string }>(
      await request(app.getHttpServer())
        .get(`${base}/grades`)
        .set('Cookie', cookieAdminA)
        .expect(200),
    );
    const courses = responseArray<{ id: string; name: string }>(
      await request(app.getHttpServer())
        .get(`${base}/courses`)
        .set('Cookie', cookieAdminA)
        .expect(200),
    );
    const section = responseArray<{ id: string }>(
      await request(app.getHttpServer())
        .get(
          `${base}/sections?academicYearId=${years.find((x) => x.year === 2027)?.id}`,
        )
        .set('Cookie', cookieAdminA)
        .expect(200),
    )[0];
    const currentYear = years.find((x) => x.year === 2027);
    const laterYear = years.find((x) => x.year === 2028);
    const firstGrade = grades[0];
    const firstCourse = courses[0];
    if (!section || !currentYear || !laterYear || !firstGrade || !firstCourse) {
      throw new Error('Academic test fixtures were not found.');
    }
    await request(app.getHttpServer())
      .post(`${base}/sections`)
      .set('Cookie', cookieAdminA)
      .send({
        academicYearId: currentYear.id,
        gradeId: firstGrade.id,
        name: 'A',
      })
      .expect(409);
    const otherYearSection = await request(app.getHttpServer())
      .post(`${base}/sections`)
      .set('Cookie', cookieAdminA)
      .send({
        academicYearId: laterYear.id,
        gradeId: firstGrade.id,
        name: 'A',
      })
      .expect(201);
    await request(app.getHttpServer())
      .get(
        `${base}/teaching/sections/${field(body(otherYearSection), 'id')}/students`,
      )
      .set('Cookie', cookieTeacherA)
      .expect(404);
    await request(app.getHttpServer())
      .post(`${base}/sections/${section.id}/assignments`)
      .set('Cookie', cookieAdminA)
      .send({ courseId: firstCourse.id, membershipId: teacherA })
      .expect(409);
  });

  it('returns one success and one conflict for concurrent enrollment and student creation', async () => {
    const base = `/institutions/${schoolA}`;
    const year = body(
      await request(app.getHttpServer())
        .post(`${base}/academic-years`)
        .set('Cookie', cookieAdminA)
        .send({ year: 2029 })
        .expect(201),
    );
    const grades = responseArray<{ id: string }>(
      await request(app.getHttpServer())
        .get(`${base}/grades`)
        .set('Cookie', cookieAdminA)
        .expect(200),
    );
    const grade = grades[0];
    if (!grade) throw new Error('Expected grade fixture.');
    const sectionA = body(
      await request(app.getHttpServer())
        .post(`${base}/sections`)
        .set('Cookie', cookieAdminA)
        .send({
          academicYearId: field(year, 'id'),
          gradeId: grade.id,
          name: 'Concurrent A',
        })
        .expect(201),
    );
    const sectionB = body(
      await request(app.getHttpServer())
        .post(`${base}/sections`)
        .set('Cookie', cookieAdminA)
        .send({
          academicYearId: field(year, 'id'),
          gradeId: grade.id,
          name: 'Concurrent B',
        })
        .expect(201),
    );
    const enrollmentStatuses = await Promise.all(
      [sectionA, sectionB].map((section) =>
        request(app.getHttpServer())
          .post(`${base}/sections/${field(section, 'id')}/enrollments`)
          .set('Cookie', cookieAdminA)
          .send({ membershipId: studentMembership })
          .then((response) => response.status),
      ),
    );
    expect(enrollmentStatuses.sort()).toEqual([201, 409]);
    const username = `parallel-${randomUUID().slice(0, 8)}`;
    const createStudent = () =>
      request(app.getHttpServer())
        .post(`${base}/students`)
        .set('Cookie', cookieAdminA)
        .send({
          fullName: 'Parallel Student',
          username,
          password: 'parallel-password-123',
        })
        .then((response) => response.status);
    const studentStatuses = await Promise.all([
      createStudent(),
      createStudent(),
    ]);
    expect(studentStatuses.sort()).toEqual([201, 409]);
  });

  it('enables RLS and rejects cross institution composite references', async () => {
    const tables = [
      'academic_years',
      'grades',
      'courses',
      'sections',
      'teaching_assignments',
      'enrollments',
    ];
    const rls = await client.query<{
      relname: string;
      relrowsecurity: boolean;
    }>(
      "SELECT relname, relrowsecurity FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relname = ANY($1::text[])",
      [tables],
    );
    expect(rls.rows).toHaveLength(tables.length);
    expect(rls.rows.every((row) => row.relrowsecurity)).toBe(true);
    const otherYear = await client.query<{ id: string }>(
      'SELECT id FROM public.academic_years WHERE institution_id=$1 LIMIT 1',
      [schoolB],
    );
    if (otherYear.rows[0]) {
      await expect(
        client.query(
          'INSERT INTO public.sections (id, institution_id, academic_year_id, grade_id, name) VALUES ($1,$2,$3,$4,$5)',
          [
            randomUUID(),
            schoolA,
            otherYear.rows[0].id,
            randomUUID(),
            'cross-tenant',
          ],
        ),
      ).rejects.toMatchObject({ code: '23503' });
    }
    await expect(
      client.query(
        'INSERT INTO public.academic_years (id, institution_id, year) VALUES ($1,$2,2200)',
        [randomUUID(), schoolA],
      ),
    ).rejects.toMatchObject({ code: '23514' });
  });
});
