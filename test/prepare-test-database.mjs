import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { Client } from 'pg';
import { configureTestDatabase } from './test-database-url.ts';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const testEnvironmentPath = resolve(projectRoot, '.env.test');
const scriptArguments = process.argv.slice(2);
const runE2e = scriptArguments.includes('--e2e');
const jestArguments = scriptArguments.filter(
  (argument) => argument !== '--e2e',
);

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

async function canConnect(connectionString) {
  const client = new Client({ connectionString });
  try {
    await client.connect();
    await client.query('SELECT 1');
    return true;
  } catch {
    return false;
  } finally {
    try {
      await client.end();
    } catch {
      // A failed local connection is reported with the safe message below.
    }
  }
}

async function main() {
  // Prisma's dotenv loader accepts these names too; do not let caller-provided
  // values redirect it away from the explicitly selected .env.test file.
  delete process.env['DOTENV_PATH'];
  delete process.env['DOTENV_OVERRIDE'];
  dotenv.config({ path: testEnvironmentPath, quiet: true });

  let connectionString;
  try {
    configureTestDatabase(process.env);
    connectionString = process.env['DATABASE_URL'];
    const testUrl = new URL(process.env['TEST_DATABASE_URL']);
    if (decodeURIComponent(testUrl.pathname.slice(1)) !== 'ely_test') {
      throw new Error(
        'TEST_DATABASE_URL must target the local ely_test database.',
      );
    }
    if (connectionString !== process.env['TEST_DATABASE_URL']) {
      throw new Error(
        'DATABASE_URL must equal the validated TEST_DATABASE_URL.',
      );
    }
  } catch (error) {
    fail(
      error instanceof Error
        ? error.message
        : 'Invalid local test database URL.',
    );
    return;
  }

  if (!(await canConnect(connectionString))) {
    fail(
      'No se puede conectar a ely_test local. Comprueba PostgreSQL y sigue las instrucciones de README.md para crear la base.',
    );
    return;
  }

  const prismaCli = resolve(projectRoot, 'node_modules/prisma/dist/prisma.js');
  if (!existsSync(prismaCli)) {
    fail(
      'No se encuentra Prisma CLI. Ejecuta npm install y vuelve a intentarlo.',
    );
    return;
  }

  process.env['DOTENV_CONFIG_PATH'] = testEnvironmentPath;
  process.env['DOTENV_CONFIG_OVERRIDE'] = 'false';
  delete process.env['DOTENV_PATH'];
  delete process.env['DOTENV_OVERRIDE'];

  const result = spawnSync(
    process.execPath,
    [prismaCli, 'db', 'migrate', '--no-advance-ref', '--no-interactive'],
    {
      cwd: projectRoot,
      env: process.env,
      stdio: 'inherit',
    },
  );

  if (result.error) {
    fail('No se pudo iniciar Prisma CLI para preparar ely_test.');
    return;
  }

  const prismaExitCode = result.status ?? 1;
  if (prismaExitCode !== 0) {
    process.exitCode = prismaExitCode;
    return;
  }

  if (!runE2e) {
    return;
  }

  const jestCli = resolve(projectRoot, 'node_modules/jest/bin/jest.js');
  const jestResult = spawnSync(
    process.execPath,
    [
      '--experimental-vm-modules',
      jestCli,
      '--config',
      './test/jest-e2e.json',
      ...jestArguments,
    ],
    {
      cwd: projectRoot,
      env: process.env,
      stdio: 'inherit',
    },
  );

  if (jestResult.error) {
    fail('No se pudo iniciar Jest para las pruebas e2e.');
    return;
  }

  process.exitCode = jestResult.status ?? 1;
}

try {
  await main();
} catch {
  fail('Falló la preparación de la base local ely_test.');
}
// SQL directo aquí aplica migraciones y prepara la base efímera de pruebas.
