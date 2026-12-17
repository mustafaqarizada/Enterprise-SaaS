import { validateEnv } from './env.js';

const DB = 'postgresql://nexus_app:pw@localhost:5432/nexus';

describe('validateEnv', () => {
  it('applies defaults', () => {
    const env = validateEnv({ DATABASE_URL: DB });
    expect(env.PORT).toBe(4000);
    expect(env.CORS_ORIGINS).toEqual(['http://localhost:3000']);
  });

  it('requires DATABASE_URL', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('rejects an invalid port', () => {
    expect(() => validateEnv({ PORT: 'abc', DATABASE_URL: DB })).toThrow(
      /Invalid environment configuration/,
    );
  });
});
