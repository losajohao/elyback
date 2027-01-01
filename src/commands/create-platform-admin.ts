import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFirstPlatformAdmin } from './platform-admin-registration.js';
import { TerminalPrompter } from './terminal-prompter.js';

const projectRoot = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const testEnvironmentPath = resolve(projectRoot, '.env.test');

function getDatabaseUrl(): URL {
  const databaseUrl = process.env['DATABASE_URL'];
  if (!databaseUrl) throw new Error('DATABASE_URL is required.');
  let url: URL;
  try {
    url = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL URL.');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    [...url.searchParams.keys()].some((key) =>
      ['host', 'hostaddr'].includes(key.toLowerCase()),
    )
  ) {
    throw new Error('DATABASE_URL must be a standard PostgreSQL URL.');
  }
  return url;
}

async function main(): Promise<void> {
  if (process.argv.length !== 2) {
    throw new Error('This command takes no arguments.');
  }
  if (
    !process.stdin.isTTY ||
    !process.stdout.isTTY ||
    typeof process.stdin.setRawMode !== 'function'
  ) {
    throw new Error('Interactive input and output terminals are required.');
  }

  delete process.env['DOTENV_PATH'];
  delete process.env['DOTENV_OVERRIDE'];
  process.env['DOTENV_CONFIG_PATH'] = testEnvironmentPath;
  process.env['DOTENV_CONFIG_OVERRIDE'] = 'false';

  const prompter = new TerminalPrompter(process.stdin, process.stdout);
  let closeDatabase: (() => Promise<void>) | undefined;
  try {
    const email = (await prompter.ask('Email: ')).toLowerCase();
    const fullName = await prompter.ask('Full name: ');
    if (!/^\S+@\S+\.\S+$/.test(email) || !fullName.trim()) {
      throw new Error('Email or full name is invalid.');
    }
    const password = await prompter.ask(
      'Password (12 to 128 characters, hidden): ',
      true,
    );
    const confirmation = await prompter.ask('Repeat password: ', true);
    if (
      password !== confirmation ||
      password.length < 12 ||
      password.length > 128
    ) {
      throw new Error('The password does not meet the requirements.');
    }

    const url = getDatabaseUrl();
    const databaseName = decodeURIComponent(url.pathname.slice(1));
    const isLocalHost = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(
      url.hostname.toLowerCase(),
    );
    process.stdout.write(`Destination: ${url.hostname}/${databaseName}\r\n`);
    if (isLocalHost) {
      if ((await prompter.ask('Type CREATE to confirm: ')) !== 'CREATE') {
        throw new Error('Creation cancelled.');
      }
    } else if (
      (await prompter.ask(`Type host ${url.hostname} to confirm: `)) !==
      url.hostname
    ) {
      throw new Error('Creation cancelled.');
    }

    const { db } = await import('../prisma/db.js');
    closeDatabase = () => db.close();
    await createFirstPlatformAdmin(db, { email, fullName, password });
    process.stdout.write('ELY platform administrator created.\r\n');
  } finally {
    prompter.close();
    await closeDatabase?.();
  }
}

try {
  await main();
} catch (error) {
  console.error(
    error instanceof Error
      ? error.message
      : 'Platform administrator creation failed.',
  );
  process.exitCode = 1;
}
