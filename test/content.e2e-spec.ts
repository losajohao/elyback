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

// Direct SQL is limited to fixture setup/cleanup and database constraint checks.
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
let teacherOther: string;
let studentMembership: string;
let foreignTopicId: string;
let foreignSectionId: string;
let foreignCourseId: string;
let adminA: string;
let adminB: string;
let teacherACookie: string;
let teacherBCookie: string;
let teacherOtherCookie: string;
let studentCookie: string;

async function addUser(name: string, email: string, password: string) {
  const id = randomUUID();
  await client.query(
    'INSERT INTO public.users (id,full_name,email,password_hash) VALUES ($1,$2,$3,$4)',
    [id, name, email, await argon2.hash(password, passwordOptions)],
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

async function addMembership(
  institutionId: string,
  userId: string,
  role: string,
) {
  const id = randomUUID();
  await client.query(
    'INSERT INTO public.memberships (id,institution_id,user_id) VALUES ($1,$2,$3)',
    [id, institutionId, userId],
  );
  await client.query(
    'INSERT INTO public.membership_roles (institution_id,membership_id,role) VALUES ($1,$2,$3)',
    [institutionId, id, role],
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

function object(response: request.Response): Record<string, unknown> {
  const parsed: unknown = JSON.parse(response.text);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Expected an object response.');
  }
  return parsed as Record<string, unknown>;
}

function field(value: Record<string, unknown>, name: string): string {
  const result = value[name];
  if (typeof result !== 'string')
    throw new Error(`Expected ${name} to be a string.`);
  return result;
}

function array<T>(response: request.Response): T[] {
  const parsed: unknown = JSON.parse(response.text);
  if (!Array.isArray(parsed)) throw new Error('Expected an array response.');
  return parsed as T[];
}

describe('Topics and materials (PostgreSQL e2e)', () => {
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
        'Content e2e tests require matching DATABASE_URL and TEST_DATABASE_URL on localhost:5432/ely_test.',
      );
    }
    client = new Client({ connectionString });
    await client.connect();
    const suffix = randomUUID().slice(0, 8);
    schoolA = await addInstitution('Content School A', `content-a-${suffix}`);
    schoolB = await addInstitution('Content School B', `content-b-${suffix}`);
    const password = 'content-password-123';
    const adminAUser = await addUser(
      'Content Admin A',
      `content-admin-a-${suffix}@example.test`,
      password,
    );
    const adminBUser = await addUser(
      'Content Admin B',
      `content-admin-b-${suffix}@example.test`,
      password,
    );
    const teacherAUser = await addUser(
      'Content Teacher A',
      `content-teacher-a-${suffix}@example.test`,
      password,
    );
    const teacherBUser = await addUser(
      'Content Teacher B',
      `content-teacher-b-${suffix}@example.test`,
      password,
    );
    const teacherOtherUser = await addUser(
      'Content Teacher Other',
      `content-teacher-other-${suffix}@example.test`,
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
    teacherOther = await addMembership(schoolB, teacherOtherUser, 'teacher');

    const testingModule: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = testingModule.createNestApplication();
    configureHttpApplication(app);
    await app.init();

    adminA = await login('/auth/login/staff', {
      email: `content-admin-a-${suffix}@example.test`,
      password,
    });
    adminB = await login('/auth/login/staff', {
      email: `content-admin-b-${suffix}@example.test`,
      password,
    });
    teacherACookie = await login('/auth/login/staff', {
      email: `content-teacher-a-${suffix}@example.test`,
      password,
    });
    teacherBCookie = await login('/auth/login/staff', {
      email: `content-teacher-b-${suffix}@example.test`,
      password,
    });
    teacherOtherCookie = await login('/auth/login/staff', {
      email: `content-teacher-other-${suffix}@example.test`,
      password,
    });

    const baseA = `/institutions/${schoolA}`;
    const year = object(
      await request(app.getHttpServer())
        .post(`${baseA}/academic-years`)
        .set('Cookie', adminA)
        .send({ year: 2030 })
        .expect(201),
    );
    const grade = object(
      await request(app.getHttpServer())
        .post(`${baseA}/grades`)
        .set('Cookie', adminA)
        .send({ name: 'Content Grade', position: 1 })
        .expect(201),
    );
    const courseA = object(
      await request(app.getHttpServer())
        .post(`${baseA}/courses`)
        .set('Cookie', adminA)
        .send({ name: 'Content Course A' })
        .expect(201),
    );
    const courseB = object(
      await request(app.getHttpServer())
        .post(`${baseA}/courses`)
        .set('Cookie', adminA)
        .send({ name: 'Content Course B' })
        .expect(201),
    );
    const sectionA = object(
      await request(app.getHttpServer())
        .post(`${baseA}/sections`)
        .set('Cookie', adminA)
        .send({
          academicYearId: field(year, 'id'),
          gradeId: field(grade, 'id'),
          name: 'Content A',
        })
        .expect(201),
    );
    await request(app.getHttpServer())
      .post(`${baseA}/sections`)
      .set('Cookie', adminA)
      .send({
        academicYearId: field(year, 'id'),
        gradeId: field(grade, 'id'),
        name: 'Content B',
      })
      .expect(201);
    await request(app.getHttpServer())
      .post(`${baseA}/sections/${field(sectionA, 'id')}/assignments`)
      .set('Cookie', adminA)
      .send({ courseId: field(courseA, 'id'), membershipId: teacherA })
      .expect(201);
    await request(app.getHttpServer())
      .post(`${baseA}/sections/${field(sectionA, 'id')}/assignments`)
      .set('Cookie', adminA)
      .send({ courseId: field(courseA, 'id'), membershipId: teacherB })
      .expect(201);
    await request(app.getHttpServer())
      .post(`${baseA}/sections/${field(sectionA, 'id')}/assignments`)
      .set('Cookie', adminA)
      .send({ courseId: field(courseB, 'id'), membershipId: teacherB })
      .expect(201);

    const studentPassword = 'content-student-password';
    const student = object(
      await request(app.getHttpServer())
        .post(`${baseA}/students`)
        .set('Cookie', adminA)
        .send({
          fullName: 'Content Student',
          username: `content-${suffix}`,
          password: studentPassword,
        })
        .expect(201),
    );
    studentMembership = field(student, 'membershipId');
    await request(app.getHttpServer())
      .post(`${baseA}/sections/${field(sectionA, 'id')}/enrollments`)
      .set('Cookie', adminA)
      .send({ membershipId: studentMembership })
      .expect(201);
    const institution = (
      await client.query<{ slug: string }>(
        'SELECT slug FROM public.institutions WHERE id=$1',
        [schoolA],
      )
    ).rows[0];
    const membership = (
      await client.query<{ username: string }>(
        'SELECT username FROM public.memberships WHERE id=$1',
        [studentMembership],
      )
    ).rows[0];
    if (!institution || !membership?.username) {
      throw new Error('Student fixture could not be loaded.');
    }
    studentCookie = await login('/auth/login/student', {
      institutionCode: institution.slug,
      username: membership.username,
      password: studentPassword,
    });
    const yearB = object(
      await request(app.getHttpServer())
        .post(`/institutions/${schoolB}/academic-years`)
        .set('Cookie', adminB)
        .send({ year: 2031 })
        .expect(201),
    );
    const gradeB = object(
      await request(app.getHttpServer())
        .post(`/institutions/${schoolB}/grades`)
        .set('Cookie', adminB)
        .send({ name: 'Foreign Grade', position: 1 })
        .expect(201),
    );
    const foreignCourse = object(
      await request(app.getHttpServer())
        .post(`/institutions/${schoolB}/courses`)
        .set('Cookie', adminB)
        .send({ name: 'Foreign Course' })
        .expect(201),
    );
    const sectionForeign = object(
      await request(app.getHttpServer())
        .post(`/institutions/${schoolB}/sections`)
        .set('Cookie', adminB)
        .send({
          academicYearId: field(yearB, 'id'),
          gradeId: field(gradeB, 'id'),
          name: 'Foreign Section',
        })
        .expect(201),
    );
    foreignSectionId = field(sectionForeign, 'id');
    foreignCourseId = field(foreignCourse, 'id');
    await request(app.getHttpServer())
      .post(`/institutions/${schoolB}/sections/${foreignSectionId}/assignments`)
      .set('Cookie', adminB)
      .send({ courseId: foreignCourseId, membershipId: teacherOther })
      .expect(201);
    const foreignTopic = object(
      await request(app.getHttpServer())
        .post(
          `/institutions/${schoolB}/teaching/sections/${foreignSectionId}/courses/${foreignCourseId}/topics`,
        )
        .set('Cookie', teacherOtherCookie)
        .send({ title: 'Foreign topic', position: 0 })
        .expect(201),
    );
    foreignTopicId = field(foreignTopic, 'id');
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
          'DELETE FROM public.materials WHERE institution_id = ANY($1::uuid[])',
          [ids],
        );
        await client.query(
          'DELETE FROM public.topics WHERE institution_id = ANY($1::uuid[])',
          [ids],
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
        if (userIds.length) {
          await client.query(
            'DELETE FROM public.users WHERE id = ANY($1::uuid[])',
            [userIds],
          );
        }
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

  it('publishes ordered topics and materials shared between assigned teachers', async () => {
    const base = `/institutions/${schoolA}`;
    const sectionId = (
      await client.query<{ id: string }>(
        'SELECT id FROM public.sections WHERE institution_id=$1 AND name=$2',
        [schoolA, 'Content A'],
      )
    ).rows[0]?.id;
    const courseId = (
      await client.query<{ id: string }>(
        'SELECT id FROM public.courses WHERE institution_id=$1 AND name=$2',
        [schoolA, 'Content Course A'],
      )
    ).rows[0]?.id;
    if (!sectionId || !courseId)
      throw new Error('Academic fixtures are missing.');
    const courseBId = (
      await client.query<{ id: string }>(
        'SELECT id FROM public.courses WHERE institution_id=$1 AND name=$2',
        [schoolA, 'Content Course B'],
      )
    ).rows[0]?.id;
    if (!courseBId) throw new Error('Second course fixture is missing.');
    expect(
      array(
        await request(app.getHttpServer())
          .get(
            `${base}/learning/sections/${sectionId}/courses/${courseBId}/topics`,
          )
          .set('Cookie', studentCookie)
          .expect(200),
      ),
    ).toEqual([]);
    const topicSecond = object(
      await request(app.getHttpServer())
        .post(
          `${base}/teaching/sections/${sectionId}/courses/${courseId}/topics`,
        )
        .set('Cookie', teacherACookie)
        .send({
          title: 'Second topic',
          description: 'A short description',
          position: 2,
        })
        .expect(201),
    );
    const topicFirst = object(
      await request(app.getHttpServer())
        .post(
          `${base}/teaching/sections/${sectionId}/courses/${courseId}/topics`,
        )
        .set('Cookie', teacherACookie)
        .send({ title: 'First topic', position: 1 })
        .expect(201),
    );
    const topicId = field(topicSecond, 'id');
    await request(app.getHttpServer())
      .post(`${base}/teaching/topics/${topicId}/materials`)
      .set('Cookie', teacherACookie)
      .send({ title: 'Text material', text: '<b>Plain text</b>', position: 3 })
      .expect(201);
    await request(app.getHttpServer())
      .post(`${base}/teaching/topics/${topicId}/materials`)
      .set('Cookie', teacherBCookie)
      .send({
        title: 'Link material',
        url: 'https://example.test/resource',
        position: 1,
      })
      .expect(201);
    await request(app.getHttpServer())
      .post(`${base}/teaching/topics/${topicId}/materials`)
      .set('Cookie', teacherBCookie)
      .send({
        title: 'Mixed material',
        text: 'Text and URL',
        url: 'http://example.test/mixed',
        position: 2,
      })
      .expect(201);

    const teacherTopics = array<{ id: string; title: string }>(
      await request(app.getHttpServer())
        .get(
          `${base}/teaching/sections/${sectionId}/courses/${courseId}/topics`,
        )
        .set('Cookie', teacherBCookie)
        .expect(200),
    );
    expect(teacherTopics.map((topic) => topic.title)).toEqual([
      'First topic',
      'Second topic',
    ]);
    expect(teacherTopics[1].id).toBe(topicId);
    const teacherMaterials = array<{ id: string; title: string }>(
      await request(app.getHttpServer())
        .get(`${base}/teaching/topics/${topicId}/materials`)
        .set('Cookie', teacherBCookie)
        .expect(200),
    );
    expect(teacherMaterials.map((material) => material.title)).toEqual([
      'Link material',
      'Mixed material',
      'Text material',
    ]);

    const studentTopics = array<{
      id: string;
      title: string;
      materials: {
        id: string;
        title: string;
        text: string | null;
        url: string | null;
      }[];
    }>(
      await request(app.getHttpServer())
        .get(
          `${base}/learning/sections/${sectionId}/courses/${courseId}/topics`,
        )
        .set('Cookie', studentCookie)
        .expect(200),
    );
    expect(studentTopics.map((topic) => topic.title)).toEqual([
      'First topic',
      'Second topic',
    ]);
    expect(studentTopics[0].id).toBe(field(topicFirst, 'id'));
    expect(studentTopics[1].id).toBe(topicId);
    expect(
      studentTopics[1].materials.map((material) => material.title),
    ).toEqual(['Link material', 'Mixed material', 'Text material']);
    expect(studentTopics[1].materials.map((material) => material.id)).toEqual(
      teacherMaterials.map((material) => material.id),
    );
    expect(studentTopics[1].materials[2].text).toBe('<b>Plain text</b>');
    expect(JSON.stringify(studentTopics)).not.toMatch(
      /teacherMembership|email|passwordHash/i,
    );
  });

  it('requires the exact teacher assignment and a student enrollment', async () => {
    const base = `/institutions/${schoolA}`;
    const sectionId = (
      await client.query<{ id: string }>(
        'SELECT id FROM public.sections WHERE institution_id=$1 AND name=$2',
        [schoolA, 'Content A'],
      )
    ).rows[0]?.id;
    const courseBId = (
      await client.query<{ id: string }>(
        'SELECT id FROM public.courses WHERE institution_id=$1 AND name=$2',
        [schoolA, 'Content Course B'],
      )
    ).rows[0]?.id;
    const sectionBId = (
      await client.query<{ id: string }>(
        'SELECT id FROM public.sections WHERE institution_id=$1 AND name=$2',
        [schoolA, 'Content B'],
      )
    ).rows[0]?.id;
    const courseAId = (
      await client.query<{ id: string }>(
        'SELECT id FROM public.courses WHERE institution_id=$1 AND name=$2',
        [schoolA, 'Content Course A'],
      )
    ).rows[0]?.id;
    if (!sectionId || !courseBId || !sectionBId || !courseAId) {
      throw new Error('Academic fixtures are missing.');
    }
    const payload = { title: 'Not assigned', position: 0 };
    await request(app.getHttpServer())
      .post(
        `${base}/teaching/sections/${sectionId}/courses/${courseBId}/topics`,
      )
      .set('Cookie', teacherACookie)
      .send(payload)
      .expect(404);
    await request(app.getHttpServer())
      .get(`${base}/teaching/sections/${sectionId}/courses/${courseBId}/topics`)
      .set('Cookie', teacherACookie)
      .expect(404);
    await request(app.getHttpServer())
      .get(
        `${base}/learning/sections/${sectionBId}/courses/${courseAId}/topics`,
      )
      .set('Cookie', studentCookie)
      .expect(404);
    await request(app.getHttpServer())
      .get(`${base}/teaching/topics/${foreignTopicId}/materials`)
      .set('Cookie', teacherACookie)
      .expect(404);
    await request(app.getHttpServer())
      .get(
        `${base}/learning/sections/${foreignSectionId}/courses/${foreignCourseId}/topics`,
      )
      .set('Cookie', studentCookie)
      .expect(404);
    await request(app.getHttpServer())
      .get(`${base}/learning/sections/${sectionId}/courses/${courseAId}/topics`)
      .set('Cookie', teacherACookie)
      .expect(403);
    await request(app.getHttpServer())
      .post(
        `${base}/teaching/sections/${sectionId}/courses/${courseBId}/topics`,
      )
      .set('Cookie', studentCookie)
      .send(payload)
      .expect(403);
    await request(app.getHttpServer())
      .post(
        `${base}/teaching/sections/${sectionId}/courses/${courseBId}/topics`,
      )
      .set('Cookie', adminA)
      .send(payload)
      .expect(403);
    await request(app.getHttpServer())
      .get(
        `/institutions/${schoolA}/teaching/sections/${randomUUID()}/courses/${randomUUID()}/topics`,
      )
      .set('Cookie', adminB)
      .expect(403);
  });

  it('rejects invalid content, bounds, and unknown fields', async () => {
    const base = `/institutions/${schoolA}`;
    const sectionId = (
      await client.query<{ id: string }>(
        'SELECT id FROM public.sections WHERE institution_id=$1 AND name=$2',
        [schoolA, 'Content A'],
      )
    ).rows[0]?.id;
    const courseId = (
      await client.query<{ id: string }>(
        'SELECT id FROM public.courses WHERE institution_id=$1 AND name=$2',
        [schoolA, 'Content Course A'],
      )
    ).rows[0]?.id;
    const gradeId = (
      await client.query<{ id: string }>(
        'SELECT id FROM public.grades WHERE institution_id=$1 LIMIT 1',
        [schoolA],
      )
    ).rows[0]?.id;
    if (!sectionId || !courseId || !gradeId)
      throw new Error('Academic fixtures are missing.');
    const topicPath = `${base}/teaching/sections/${sectionId}/courses/${courseId}/topics`;
    await request(app.getHttpServer())
      .post(topicPath)
      .set('Cookie', teacherACookie)
      .send({ title: ' ', position: 0 })
      .expect(400);
    await request(app.getHttpServer())
      .post(topicPath)
      .set('Cookie', teacherACookie)
      .send({ title: 'x'.repeat(201), position: 0 })
      .expect(400);
    await request(app.getHttpServer())
      .post(topicPath)
      .set('Cookie', teacherACookie)
      .send({
        title: 'Long description',
        description: 'x'.repeat(2001),
        position: 0,
      })
      .expect(400);
    await request(app.getHttpServer())
      .post(topicPath)
      .set('Cookie', teacherACookie)
      .send({ title: 'Invalid position', position: 10001 })
      .expect(400);
    await request(app.getHttpServer())
      .post(topicPath)
      .set('Cookie', teacherACookie)
      .send({ title: 'Unknown field', position: 0, other: true })
      .expect(400);
    await request(app.getHttpServer())
      .post(`${base}/grades`)
      .set('Cookie', adminA)
      .send({ name: 'Out of range', position: 10001 })
      .expect(400);
    await request(app.getHttpServer())
      .post(topicPath)
      .set('Cookie', teacherACookie)
      .send({ title: 'Bad\u0000Topic', position: 0 })
      .expect(400);
    await request(app.getHttpServer())
      .post(`${base}/grades`)
      .set('Cookie', adminA)
      .send({ name: 'Bad\u0000Grade', position: 1 })
      .expect(400);
    const topic = object(
      await request(app.getHttpServer())
        .post(topicPath)
        .set('Cookie', teacherACookie)
        .send({ title: 'Validation topic', position: 0 })
        .expect(201),
    );
    const materialPath = `${base}/teaching/topics/${field(topic, 'id')}/materials`;
    for (const invalid of [
      { title: 'No source', position: 0 },
      { title: 'Bad scheme', url: 'javascript:alert(1)', position: 0 },
      { title: ' ', text: 'body', position: 0 },
      { title: 'Long text', text: 'x'.repeat(20001), position: 0 },
      { title: 'Long URL', url: `https://${'x'.repeat(2041)}`, position: 0 },
      { title: 'x'.repeat(201), text: 'body', position: 0 },
      { title: 'Position', text: 'body', position: 10001 },
      { title: 'Unknown', text: 'body', position: 0, extra: true },
    ]) {
      await request(app.getHttpServer())
        .post(materialPath)
        .set('Cookie', teacherACookie)
        .send(invalid)
        .expect(400);
    }
    await expect(
      client.query(
        'INSERT INTO public.topics (id,institution_id,section_id,course_id,teacher_membership_id,title,position) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [
          randomUUID(),
          schoolA,
          sectionId,
          courseId,
          teacherOther,
          'Cross tenant',
          0,
        ],
      ),
    ).rejects.toMatchObject({ code: '23503' });
    await expect(
      client.query(
        'INSERT INTO public.materials (id,institution_id,topic_id,teacher_membership_id,title,position) VALUES ($1,$2,$3,$4,$5,$6)',
        [randomUUID(), schoolA, field(topic, 'id'), teacherA, 'No content', 0],
      ),
    ).rejects.toMatchObject({ code: '23514' });
    await expect(
      client.query(
        'INSERT INTO public.materials (id,institution_id,topic_id,teacher_membership_id,title,url,position) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [
          randomUUID(),
          schoolA,
          field(topic, 'id'),
          teacherA,
          'Bad URL',
          'javascript:alert(1)',
          0,
        ],
      ),
    ).rejects.toMatchObject({ code: '23514' });
    const rls = await client.query<{
      relname: string;
      relrowsecurity: boolean;
    }>(
      "SELECT relname, relrowsecurity FROM pg_class WHERE relnamespace='public'::regnamespace AND relname = ANY($1::text[])",
      [['topics', 'materials']],
    );
    expect(rls.rows).toHaveLength(2);
    expect(rls.rows.every((row) => row.relrowsecurity)).toBe(true);
  });
});
