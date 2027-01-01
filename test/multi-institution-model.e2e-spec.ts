import { randomUUID } from 'node:crypto';
import { Client, type QueryResultRow } from 'pg';
import { validateTestDatabaseUrl } from './test-database-url.js';

type CountRow = QueryResultRow & { count: string };

interface PostgresError extends Error {
  code?: string;
}

let client: Client | undefined;
let savepointId = 0;

function database(): Client {
  if (!client) {
    throw new Error('The PostgreSQL test client is not connected.');
  }
  return client;
}

async function inTransaction(action: () => Promise<void>): Promise<void> {
  await database().query('BEGIN');
  try {
    await action();
  } finally {
    await database().query('ROLLBACK');
  }
}

async function expectSqlState(
  action: () => Promise<unknown>,
  expectedCode: string,
): Promise<void> {
  const savepoint = `expected_failure_${savepointId++}`;
  await database().query(`SAVEPOINT ${savepoint}`);
  let caught: unknown;
  try {
    await action();
  } catch (error) {
    caught = error;
  }
  await database().query(`ROLLBACK TO SAVEPOINT ${savepoint}`);
  await database().query(`RELEASE SAVEPOINT ${savepoint}`);

  expect(caught).toBeDefined();
  expect((caught as PostgresError).code).toBe(expectedCode);
}

async function insertInstitution(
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

async function insertUser(
  fullName: string,
  email: string | null = null,
): Promise<string> {
  const id = randomUUID();
  await database().query(
    'INSERT INTO public.users (id, full_name, email) VALUES ($1, $2, $3)',
    [id, fullName, email],
  );
  return id;
}

async function insertMembership(
  institutionId: string,
  userId: string,
  status = 'active',
): Promise<string> {
  const id = randomUUID();
  await database().query(
    'INSERT INTO public.memberships (id, institution_id, user_id, status) VALUES ($1, $2, $3, $4)',
    [id, institutionId, userId, status],
  );
  return id;
}

async function insertRole(
  institutionId: string,
  membershipId: string,
  role: string,
): Promise<void> {
  await database().query(
    'INSERT INTO public.membership_roles (institution_id, membership_id, role) VALUES ($1, $2, $3)',
    [institutionId, membershipId, role],
  );
}

async function countRows(
  table: 'institutions' | 'membership_roles',
  id: string,
) {
  const column = table === 'institutions' ? 'id' : 'membership_id';
  const result = await database().query<CountRow>(
    `SELECT count(*)::text AS count FROM public.${table} WHERE ${column} = $1`,
    [id],
  );
  return Number(result.rows[0]?.count ?? 0);
}

describe('multi-institution model constraints (PostgreSQL e2e)', () => {
  beforeAll(async () => {
    const connectionString = validateTestDatabaseUrl(
      process.env['TEST_DATABASE_URL'],
    );
    if (process.env['DATABASE_URL'] !== connectionString) {
      throw new Error(
        'DATABASE_URL must equal the validated TEST_DATABASE_URL.',
      );
    }
    const url = new URL(connectionString);
    if (decodeURIComponent(url.pathname.slice(1)) !== 'ely_test') {
      throw new Error(
        'Multi-institution e2e tests require the local ely_test database.',
      );
    }

    client = new Client({ connectionString });
    await client.connect();
  });

  afterAll(async () => {
    if (client) {
      await client.end();
    }
  });

  it('accepts institutions and enforces slug, name, and status constraints', async () => {
    await inTransaction(async () => {
      const institutionId = await insertInstitution(
        'Colegio E2E válido',
        `e2e-${randomUUID()}`,
      );
      expect(institutionId).toMatch(/[0-9a-f-]{36}/i);

      const slug = `duplicado-${randomUUID()}`;
      await insertInstitution('Primera institución', slug);
      await expectSqlState(
        () => insertInstitution('Segunda institución', slug),
        '23505',
      );
      await expectSqlState(
        () => insertInstitution('Slug inválido', 'No válido'),
        '23514',
      );
      await expectSqlState(
        () => insertInstitution('', `e2e-${randomUUID()}`),
        '23514',
      );
      await expectSqlState(
        () => insertInstitution(' ', `e2e-${randomUUID()}`),
        '23514',
      );
      await expectSqlState(
        () =>
          insertInstitution(
            'Estado inválido',
            `e2e-${randomUUID()}`,
            'archived',
          ),
        '23514',
      );
    });
  });

  it('allows multiple users without email and validates email and full name', async () => {
    await inTransaction(async () => {
      const firstId = await insertUser('Alumna sin correo');
      const secondId = await insertUser('Alumno sin correo');
      expect(firstId).not.toBe(secondId);

      const email = `e2e-${randomUUID()}@example.test`;
      await insertUser('Usuario con correo', email);
      await expectSqlState(() => insertUser('Correo repetido', email), '23505');
      await expectSqlState(
        () => insertUser('Mayúsculas', `E2E-${randomUUID()}@example.test`),
        '23514',
      );
      await expectSqlState(() => insertUser('Correo vacío', ''), '23514');
      await expectSqlState(
        () =>
          insertUser('Correo con espacio', `e2e ${randomUUID()}@example.test`),
        '23514',
      );
      await expectSqlState(() => insertUser(''), '23514');
      await expectSqlState(() => insertUser(' '), '23514');
    });
  });

  it('allows one user in several institutions and rejects invalid memberships', async () => {
    await inTransaction(async () => {
      const firstInstitution = await insertInstitution(
        'Institución uno',
        `e2e-${randomUUID()}`,
      );
      const secondInstitution = await insertInstitution(
        'Institución dos',
        `e2e-${randomUUID()}`,
      );
      const userId = await insertUser('Usuario compartido');
      const membershipId = await insertMembership(firstInstitution, userId);
      const secondMembershipId = await insertMembership(
        secondInstitution,
        userId,
      );
      expect(secondMembershipId).not.toBe(membershipId);

      await expectSqlState(
        () => insertMembership(firstInstitution, userId),
        '23505',
      );
      await expectSqlState(
        () => insertMembership(firstInstitution, randomUUID()),
        '23503',
      );
      await expectSqlState(
        () => insertMembership(randomUUID(), userId),
        '23503',
      );
      const unattachedUserId = await insertUser('Usuario sin pertenencia');
      await expectSqlState(
        () => insertMembership(firstInstitution, unattachedUserId, 'invited'),
        '23514',
      );
    });
  });

  it('allows several roles and rejects repeated, unknown, or cross-institution roles', async () => {
    await inTransaction(async () => {
      const institutionId = await insertInstitution(
        'Institución de roles',
        `e2e-${randomUUID()}`,
      );
      const otherInstitutionId = await insertInstitution(
        'Otra institución de roles',
        `e2e-${randomUUID()}`,
      );
      const userId = await insertUser('Usuario con varios roles');
      const membershipId = await insertMembership(institutionId, userId);

      await insertRole(institutionId, membershipId, 'admin');
      await insertRole(institutionId, membershipId, 'teacher');
      await insertRole(institutionId, membershipId, 'student');
      await expectSqlState(
        () => insertRole(institutionId, membershipId, 'admin'),
        '23505',
      );
      await expectSqlState(
        () => insertRole(institutionId, membershipId, 'guardian'),
        '23514',
      );
      const otherUserId = await insertUser('Usuario de otra pertenencia');
      const otherMembershipId = await insertMembership(
        institutionId,
        otherUserId,
      );
      await expectSqlState(
        () => insertRole(otherInstitutionId, otherMembershipId, 'admin'),
        '23503',
      );
    });
  });

  it('restricts institution and user deletion and cascades membership roles', async () => {
    await inTransaction(async () => {
      const institutionId = await insertInstitution(
        'Institución con pertenencia',
        `e2e-${randomUUID()}`,
      );
      const userId = await insertUser('Usuario con pertenencia');
      const membershipId = await insertMembership(institutionId, userId);
      await insertRole(institutionId, membershipId, 'student');

      await expectSqlState(
        () =>
          database().query('DELETE FROM public.institutions WHERE id = $1', [
            institutionId,
          ]),
        '23503',
      );
      await expectSqlState(
        () =>
          database().query('DELETE FROM public.users WHERE id = $1', [userId]),
        '23503',
      );

      await database().query('DELETE FROM public.memberships WHERE id = $1', [
        membershipId,
      ]);
      expect(await countRows('membership_roles', membershipId)).toBe(0);
    });
  });

  it('enables RLS and hides existing rows from a role without bypass privileges', async () => {
    await inTransaction(async () => {
      const institutionId = await insertInstitution(
        'Institución protegida por RLS',
        `e2e-${randomUUID()}`,
      );
      const userId = await insertUser('Usuario protegido por RLS');
      const membershipId = await insertMembership(institutionId, userId);
      await insertRole(institutionId, membershipId, 'student');
      const rls = await database().query<CountRow>(
        `SELECT count(*)::text AS count
         FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname = 'public'
           AND c.relname = ANY($1::text[])
           AND c.relrowsecurity`,
        [['institutions', 'users', 'memberships', 'membership_roles']],
      );
      expect(Number(rls.rows[0]?.count ?? 0)).toBe(4);
      const ownerCounts = await database().query<{
        institutions: string;
        users: string;
        memberships: string;
        membershipRoles: string;
      }>(
        `SELECT
           (SELECT count(*)::text FROM public.institutions WHERE id = $1) AS institutions,
           (SELECT count(*)::text FROM public.users WHERE id = $2) AS users,
           (SELECT count(*)::text FROM public.memberships WHERE id = $3) AS memberships,
           (SELECT count(*)::text FROM public.membership_roles WHERE membership_id = $3) AS "membershipRoles"`,
        [institutionId, userId, membershipId],
      );
      expect(ownerCounts.rows[0]).toEqual({
        institutions: '1',
        users: '1',
        memberships: '1',
        membershipRoles: '1',
      });

      const roleName = `ely_rls_probe_${randomUUID().replaceAll('-', '')}`;
      const quotedRoleName = `"${roleName}"`;
      await database().query(`CREATE ROLE ${quotedRoleName} NOLOGIN`);
      await database().query(
        `GRANT USAGE ON SCHEMA public TO ${quotedRoleName}`,
      );
      await database().query(
        `GRANT SELECT ON TABLE public.institutions, public.users, public.memberships, public.membership_roles TO ${quotedRoleName}`,
      );
      await database().query(`SET LOCAL ROLE ${quotedRoleName}`);

      const restrictedCounts = await database().query<{
        institutions: string;
        users: string;
        memberships: string;
        membershipRoles: string;
      }>(
        `SELECT
           (SELECT count(*)::text FROM public.institutions WHERE id = $1) AS institutions,
           (SELECT count(*)::text FROM public.users WHERE id = $2) AS users,
           (SELECT count(*)::text FROM public.memberships WHERE id = $3) AS memberships,
           (SELECT count(*)::text FROM public.membership_roles WHERE membership_id = $3) AS "membershipRoles"`,
        [institutionId, userId, membershipId],
      );
      expect(restrictedCounts.rows[0]).toEqual({
        institutions: '0',
        users: '0',
        memberships: '0',
        membershipRoles: '0',
      });
      await database().query('RESET ROLE');
    });
  });
});
// SQL directo aquí prepara fixtures y verifica restricciones, permisos y RLS sin pasar por el código probado.
