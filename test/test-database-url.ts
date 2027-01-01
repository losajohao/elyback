const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/** Validates a test connection string without including credentials in errors. */
export function validateTestDatabaseUrl(value: string | undefined): string {
  if (!value) {
    throw new Error('TEST_DATABASE_URL is required for e2e tests.');
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('TEST_DATABASE_URL must be a valid PostgreSQL URL.');
  }

  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw new Error(
      'TEST_DATABASE_URL must use the postgres or postgresql protocol.',
    );
  }

  const host = url.hostname.toLowerCase();
  if (!LOCAL_HOSTS.has(host)) {
    throw new Error('TEST_DATABASE_URL must use localhost, 127.0.0.1, or ::1.');
  }

  for (const key of url.searchParams.keys()) {
    if (key.toLowerCase() === 'host' || key.toLowerCase() === 'hostaddr') {
      throw new Error(
        'TEST_DATABASE_URL must not contain host redirection parameters.',
      );
    }
  }

  let databaseName: string;
  try {
    databaseName = decodeURIComponent(url.pathname.slice(1));
  } catch {
    throw new Error('TEST_DATABASE_URL must contain a valid database name.');
  }

  if (!databaseName) {
    throw new Error('TEST_DATABASE_URL must contain a database name.');
  }
  if (databaseName === 'ely_db') {
    throw new Error(
      'TEST_DATABASE_URL must target a separate test database, not ely_db.',
    );
  }

  return value;
}

export function configureTestDatabase(environment: NodeJS.ProcessEnv): void {
  const connectionString = validateTestDatabaseUrl(
    environment['TEST_DATABASE_URL'],
  );
  environment['DATABASE_URL'] = connectionString;
}
