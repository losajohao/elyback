import {
  configureTestDatabase,
  validateTestDatabaseUrl,
} from '../test/test-database-url.js';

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
});
