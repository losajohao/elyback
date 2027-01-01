import {
  configureTestDatabase,
  validateTestDatabaseUrl,
} from '../test/test-database-url.js';

const credentialRejections = [
  {
    reason: 'a remote host',
    makeUrl: (password: string) =>
      `postgresql://user:${password}@db.example.com:5432/ely_test`,
  },
  {
    reason: 'a host redirect parameter',
    makeUrl: (password: string) =>
      `postgresql://user:${password}@localhost:5432/ely_test?host=db.example.com`,
  },
  {
    reason: 'a host address redirect parameter',
    makeUrl: (password: string) =>
      `postgresql://user:${password}@localhost:5432/ely_test?hostaddr=203.0.113.8`,
  },
  {
    reason: 'the protected development database',
    makeUrl: (password: string) =>
      `postgresql://user:${password}@localhost:5432/ely_db`,
  },
  {
    reason: 'an unsupported protocol',
    makeUrl: (password: string) =>
      `https://user:${password}@localhost:5432/ely_test`,
  },
  {
    reason: 'a missing database name',
    makeUrl: (password: string) =>
      `postgresql://user:${password}@localhost:5432/`,
  },
  {
    reason: 'a malformed URL',
    makeUrl: (password: string) =>
      `postgresql://user:${password}@localhost:99999/ely_test`,
  },
];

describe('test database URL validation', () => {
  it.each(['localhost', '127.0.0.1', '[::1]'])(
    'accepts local host %s',
    (host) => {
      const value = `postgresql://user:password@${host}:5432/ely_test`;
      expect(validateTestDatabaseUrl(value)).toBe(value);
    },
  );

  it.each([
    'postgresql://user:password@supabase.example:5432/ely_test',
    'postgresql://user:password@db.example.com:5432/ely_test',
    'postgresql://user:password@localhost:5432/ely_test?host=db.example.com',
    'postgresql://user:password@localhost:5432/ely_test?hostaddr=203.0.113.8',
    'postgresql://user:password@localhost:5432/ely_db',
    'http://user:password@localhost:5432/ely_test',
    'postgresql://user:password@localhost:5432/',
  ])('rejects unsafe URL %s', (value) => {
    expect(() => validateTestDatabaseUrl(value)).toThrow();
  });

  it('rejects a missing or malformed URL without exposing credentials', () => {
    expect(() => validateTestDatabaseUrl(undefined)).toThrow(
      /TEST_DATABASE_URL/,
    );
    expect(() => validateTestDatabaseUrl('not a URL')).toThrow(
      /valid PostgreSQL URL/,
    );
  });

  it('sets DATABASE_URL to the validated test URL', () => {
    const environment: NodeJS.ProcessEnv = {
      DATABASE_URL: 'postgresql://remote.example/production',
      TEST_DATABASE_URL: 'postgresql://user:password@localhost:5432/ely_test',
    };

    configureTestDatabase(environment);

    expect(environment['DATABASE_URL']).toBe(environment['TEST_DATABASE_URL']);
  });

  it.each(credentialRejections)(
    'does not expose credentials when rejecting $reason',
    ({ makeUrl }) => {
      const password = 'recognizable-secret-sentinel-48c91';
      let thrown: unknown;
      try {
        validateTestDatabaseUrl(makeUrl(password));
      } catch (error) {
        thrown = error;
      }

      expect(thrown).toBeInstanceOf(Error);
      if (!(thrown instanceof Error)) {
        return;
      }

      const causeText =
        thrown.cause instanceof Error
          ? `${thrown.cause.message}\n${thrown.cause.stack ?? ''}`
          : typeof thrown.cause === 'string'
            ? thrown.cause
            : JSON.stringify(thrown.cause ?? '');
      expect(thrown.message).not.toContain(password);
      expect(thrown.stack ?? '').not.toContain(password);
      expect(causeText).not.toContain(password);
    },
  );
});
