import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Client } from 'pg';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { hashPassword } from '../src/auth/password-hasher.js';
import { configureHttpApplication } from '../src/http-application.js';
import { validateTestDatabaseUrl } from './test-database-url.js';

// SQL directo solo para preparar datos, limpiarlos y comprobar restricciones.
const password = 'tasks-password-123';
const suffix = randomUUID().slice(0, 8);
let client: Client;
let app: INestApplication<App>;
let passwordHash: string;
let schoolA: string;
let schoolB: string;
let sectionId: string;
let courseId: string;
let teacher: string;
let unassigned: string;
let foreignTeacher: string;
let student: string;
let classmate: string;
let outsider: string;
let studentMembership: string;

interface SubmissionView {
  id: string;
  text: string | null;
  url: string | null;
  submittedAt: string;
  late: boolean;
  grade: number | null;
  feedback: string | null;
}

async function insert(table: string, values: Record<string, unknown>) {
  const id = randomUUID();
  const columns = ['id', ...Object.keys(values)];
  await client.query(
    `INSERT INTO public.${table} (${columns.join(',')}) VALUES (${columns.map((_, index) => `$${index + 1}`).join(',')})`,
    [id, ...Object.values(values)],
  );
  return id;
}

async function addPerson(
  institutionId: string,
  role: 'teacher' | 'student',
  name: string,
) {
  const key = `${name}-${suffix}`;
  const isStudent = role === 'student';
  const userId = await insert('users', {
    full_name: `Tasks ${name}`,
    email: isStudent ? null : `${key}@example.test`,
    password_hash: passwordHash,
  });
  const membershipId = await insert('memberships', {
    institution_id: institutionId,
    user_id: userId,
    username: isStudent ? key : null,
  });
  await client.query(
    'INSERT INTO public.membership_roles (institution_id,membership_id,role) VALUES ($1,$2,$3)',
    [institutionId, membershipId, role],
  );
  const response = await request(app.getHttpServer())
    .post(`/auth/login/${isStudent ? 'student' : 'staff'}`)
    .send(
      isStudent
        ? { institutionCode: `tasks-a-${suffix}`, username: key, password }
        : { email: `${key}@example.test`, password },
    )
    .expect(201);
  const cookie = response.headers['set-cookie'][0].split(';', 1)[0] ?? '';
  return { membershipId, cookie };
}

const base = () => `/institutions/${schoolA}`;
const tasksPath = (area: 'teaching' | 'learning') =>
  `${base()}/${area}/sections/${sectionId}/courses/${courseId}/tasks`;
const inOneHour = () => new Date(Date.now() + 3_600_000).toISOString();

async function createTask(title: string) {
  const response = await request(app.getHttpServer())
    .post(tasksPath('teaching'))
    .set('Cookie', teacher)
    .send({ title, dueAt: inOneHour() })
    .expect(201);
  return (response.body as { id: string }).id;
}

const submit = (cookie: string, taskId: string, body: object) =>
  request(app.getHttpServer())
    .put(`${base()}/learning/tasks/${taskId}/submission`)
    .set('Cookie', cookie)
    .send(body);

const grade = (cookie: string, submissionId: string, body: object) =>
  request(app.getHttpServer())
    .put(`${base()}/teaching/submissions/${submissionId}/grade`)
    .set('Cookie', cookie)
    .send(body);

async function ownSubmission(cookie: string, taskId: string) {
  const response = await request(app.getHttpServer())
    .get(tasksPath('learning'))
    .set('Cookie', cookie)
    .expect(200);
  const tasks = response.body as {
    id: string;
    submission: SubmissionView | null;
  }[];
  return tasks.find(({ id }) => id === taskId)?.submission ?? null;
}

describe('Tasks and submissions (PostgreSQL e2e)', () => {
  beforeAll(async () => {
    const connectionString = validateTestDatabaseUrl(
      process.env['TEST_DATABASE_URL'],
    );
    if (
      new URL(connectionString).pathname !== '/ely_test' ||
      process.env['DATABASE_URL'] !== connectionString
    ) {
      throw new Error('Tasks e2e tests require local ely_test.');
    }
    client = new Client({ connectionString });
    await client.connect();
    const testingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = testingModule.createNestApplication();
    configureHttpApplication(app);
    await app.init();

    passwordHash = await hashPassword(password);
    schoolA = await insert('institutions', {
      name: 'Tasks School A',
      slug: `tasks-a-${suffix}`,
    });
    schoolB = await insert('institutions', {
      name: 'Tasks School B',
      slug: `tasks-b-${suffix}`,
    });
    const yearId = await insert('academic_years', {
      institution_id: schoolA,
      year: 2040,
    });
    const gradeId = await insert('grades', {
      institution_id: schoolA,
      name: 'Tasks Grade',
      position: 1,
    });
    courseId = await insert('courses', {
      institution_id: schoolA,
      name: 'Tasks Course',
    });
    const addSection = (name: string) =>
      insert('sections', {
        institution_id: schoolA,
        academic_year_id: yearId,
        grade_id: gradeId,
        name,
      });
    sectionId = await addSection('A');
    const otherSectionId = await addSection('B');

    const assigned = await addPerson(schoolA, 'teacher', 'teacher');
    teacher = assigned.cookie;
    await insert('teaching_assignments', {
      institution_id: schoolA,
      section_id: sectionId,
      course_id: courseId,
      teacher_membership_id: assigned.membershipId,
    });
    unassigned = (await addPerson(schoolA, 'teacher', 'unassigned')).cookie;
    foreignTeacher = (await addPerson(schoolB, 'teacher', 'foreign')).cookie;
    const enroll = async (name: string, section: string) => {
      const person = await addPerson(schoolA, 'student', name);
      await insert('enrollments', {
        institution_id: schoolA,
        academic_year_id: yearId,
        section_id: section,
        student_membership_id: person.membershipId,
      });
      return person;
    };
    const main = await enroll('student', sectionId);
    student = main.cookie;
    studentMembership = main.membershipId;
    classmate = (await enroll('classmate', sectionId)).cookie;
    outsider = (await enroll('outsider', otherSectionId)).cookie;
  });

  afterAll(async () => {
    try {
      if (client && schoolA && schoolB) {
        const ids = [[schoolA, schoolB]];
        const users = await client.query<{ id: string }>(
          'SELECT user_id AS id FROM public.memberships WHERE institution_id = ANY($1::uuid[])',
          ids,
        );
        for (const table of [
          'submissions',
          'tasks',
          'enrollments',
          'teaching_assignments',
          'sections',
          'academic_years',
          'grades',
          'courses',
          'memberships',
        ]) {
          await client.query(
            `DELETE FROM public.${table} WHERE institution_id = ANY($1::uuid[])`,
            ids,
          );
        }
        await client.query(
          'DELETE FROM public.users WHERE id = ANY($1::uuid[])',
          [users.rows.map(({ id }) => id)],
        );
        await client.query(
          'DELETE FROM public.institutions WHERE id = ANY($1::uuid[])',
          ids,
        );
      }
    } finally {
      if (app) await app.close();
      if (client) await client.end();
    }
  });

  it('lets a student submit and replace until the teacher grades', async () => {
    const taskId = await createTask('Full flow');
    expect(await ownSubmission(student, taskId)).toBeNull();
    await submit(student, taskId, { text: 'First' }).expect(204);
    const first = await ownSubmission(student, taskId);
    await submit(student, taskId, { url: 'https://example.test/work' }).expect(
      204,
    );
    const second = await ownSubmission(student, taskId);
    expect(second).toMatchObject({
      id: first?.id,
      text: null,
      url: 'https://example.test/work',
      late: false,
      grade: null,
    });
    if (!first || !second) throw new Error('Expected submissions.');

    // El profesor leyó la primera entrega, pero el alumno ya la cambió.
    await grade(teacher, second.id, {
      grade: 10,
      submittedAt: first.submittedAt,
    }).expect(409);
    await grade(teacher, second.id, {
      grade: 18,
      feedback: 'Bien',
      submittedAt: second.submittedAt,
    }).expect(204);
    await submit(student, taskId, { text: 'Too late' }).expect(409);
    expect(await ownSubmission(student, taskId)).toMatchObject({
      url: 'https://example.test/work',
      grade: 18,
      feedback: 'Bien',
    });
    // El profesor puede corregir su nota.
    await grade(teacher, second.id, {
      grade: 0,
      submittedAt: second.submittedAt,
    }).expect(204);
    expect(await ownSubmission(student, taskId)).toMatchObject({
      grade: 0,
      feedback: null,
    });

    const list = await request(app.getHttpServer())
      .get(`${base()}/teaching/tasks/${taskId}/submissions`)
      .set('Cookie', teacher)
      .expect(200);
    const { students } = list.body as {
      students: { fullName: string; submission: SubmissionView | null }[];
    };
    expect(
      students.map(({ fullName, submission }) => [
        fullName,
        submission?.grade ?? null,
      ]),
    ).toEqual([
      ['Tasks classmate', null],
      ['Tasks student', 0],
    ]);
    expect(await ownSubmission(classmate, taskId)).toBeNull();
  });

  it('accepts late submissions and marks them', async () => {
    const taskId = await createTask('Late');
    await client.query(
      "UPDATE public.tasks SET due_at = now() - interval '1 hour' WHERE id=$1",
      [taskId],
    );
    await submit(student, taskId, { text: 'Late work' }).expect(204);
    expect(await ownSubmission(student, taskId)).toMatchObject({ late: true });
  });

  it('keeps one submission when the student sends twice at once', async () => {
    const taskId = await createTask('Concurrent');
    const responses = await Promise.all([
      submit(student, taskId, { text: 'One' }),
      submit(student, taskId, { text: 'Two' }),
    ]);
    expect(responses.every(({ status }) => [204, 409].includes(status))).toBe(
      true,
    );
    const rows = await client.query(
      'SELECT id FROM public.submissions WHERE task_id=$1',
      [taskId],
    );
    expect(rows.rows).toHaveLength(1);
  });

  it('restricts tasks, submissions and grades to the course', async () => {
    const taskId = await createTask('Permissions');
    await submit(student, taskId, { text: 'Work' }).expect(204);
    const submission = await ownSubmission(student, taskId);
    if (!submission) throw new Error('Expected a submission.');
    const valid = { grade: 20, submittedAt: submission.submittedAt };
    const server = app.getHttpServer();
    const submissionsPath = `${base()}/teaching/tasks/${taskId}/submissions`;

    for (const [cookie, status] of [
      [unassigned, 404],
      [foreignTeacher, 403],
      [student, 403],
    ] as const) {
      await request(server)
        .post(tasksPath('teaching'))
        .set('Cookie', cookie)
        .send({ title: 'No', dueAt: inOneHour() })
        .expect(status);
      await request(server)
        .get(tasksPath('teaching'))
        .set('Cookie', cookie)
        .expect(status);
      await request(server)
        .get(submissionsPath)
        .set('Cookie', cookie)
        .expect(status);
      await grade(cookie, submission.id, valid).expect(status);
    }
    await request(server).get(submissionsPath).expect(401);
    await submit(outsider, taskId, { text: 'No' }).expect(404);
    await submit(teacher, taskId, { text: 'No' }).expect(403);
    await request(server)
      .get(tasksPath('learning'))
      .set('Cookie', outsider)
      .expect(404);
    // Un identificador válido usado desde otro colegio no revela la tarea.
    await request(server)
      .get(`/institutions/${schoolB}/teaching/tasks/${taskId}/submissions`)
      .set('Cookie', foreignTeacher)
      .expect(404);
    expect(await ownSubmission(student, taskId)).toMatchObject({ grade: null });
  });

  it('validates input and database constraints', async () => {
    const server = app.getHttpServer();
    for (const invalid of [
      { title: ' ', dueAt: inOneHour() },
      { title: 'Past', dueAt: '2020-01-01T00:00:00Z' },
      { title: 'No zone', dueAt: '2050-01-01T00:00:00' },
      { title: 'No day', dueAt: '2050-02-31T00:00:00Z' },
      { title: 'Missing' },
      { title: 'Unknown', dueAt: inOneHour(), extra: true },
    ]) {
      await request(server)
        .post(tasksPath('teaching'))
        .set('Cookie', teacher)
        .send(invalid)
        .expect(400);
    }
    const taskId = await createTask('Validation');
    for (const invalid of [
      {},
      { text: '   ' },
      { url: 'javascript:alert(1)' },
      { text: 'x'.repeat(20001) },
    ]) {
      await submit(student, taskId, invalid).expect(400);
    }
    await submit(student, taskId, { text: 'Work' }).expect(204);
    const submission = await ownSubmission(student, taskId);
    if (!submission) throw new Error('Expected a submission.');
    for (const value of [-1, 21, 10.5, '15', null]) {
      await grade(teacher, submission.id, {
        grade: value,
        submittedAt: submission.submittedAt,
      }).expect(400);
    }
    await expect(
      client.query('UPDATE public.submissions SET grade=15 WHERE id=$1', [
        submission.id,
      ]),
    ).rejects.toMatchObject({ code: '23514' });
    await expect(
      insert('submissions', {
        institution_id: schoolB,
        task_id: taskId,
        student_membership_id: studentMembership,
        text: 'Cross tenant',
        submitted_at: new Date(),
      }),
    ).rejects.toMatchObject({ code: '23503' });
    const rls = await client.query<{ relrowsecurity: boolean }>(
      "SELECT relrowsecurity FROM pg_class WHERE relnamespace='public'::regnamespace AND relname IN ('tasks','submissions')",
    );
    expect(rls.rows).toEqual([
      { relrowsecurity: true },
      { relrowsecurity: true },
    ]);
  });
});
