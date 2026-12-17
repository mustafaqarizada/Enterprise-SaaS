import { validateEnv } from './env.js';

describe('validateEnv', () => {
  it('applies defaults', () => {
    const env = validateEnv({});
    expect(env.PORT).toBe(4000);
    expect(env.CORS_ORIGINS).toEqual(['http://localhost:3000']);
  });

  it('rejects an invalid port', () => {
    expect(() => validateEnv({ PORT: 'abc' })).toThrow(/Invalid environment configuration/);
  });
});
