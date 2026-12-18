import { validateEnv } from './env.js';

const DB = 'postgresql://nexus_app:pw@localhost:5432/nexus';
const SECRET = 'x'.repeat(32);
const base = { DATABASE_URL: DB, JWT_ACCESS_SECRET: SECRET };

describe('validateEnv', () => {
  it('applies defaults', () => {
    const env = validateEnv(base);
    expect(env.PORT).toBe(4000);
    expect(env.CORS_ORIGINS).toEqual(['http://localhost:3000']);
  });

  it('requires DATABASE_URL', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('requires a long JWT secret', () => {
    expect(() => validateEnv({ DATABASE_URL: DB, JWT_ACCESS_SECRET: 'short' })).toThrow(
      /JWT_ACCESS_SECRET/,
    );
  });

  it('parses auth settings with safe defaults', () => {
    const env = validateEnv(base);
    expect(env.ACCESS_TOKEN_TTL_SECONDS).toBe(900);
    expect(env.LOGIN_MAX_ATTEMPTS).toBe(5);
    expect(env.COOKIE_SECURE).toBeUndefined();
    expect(validateEnv({ ...base, COOKIE_SECURE: 'false' }).COOKIE_SECURE).toBe(false);
  });

  it('rejects an invalid port', () => {
    expect(() => validateEnv({ ...base, PORT: 'abc' })).toThrow(
      /Invalid environment configuration/,
    );
  });
});
