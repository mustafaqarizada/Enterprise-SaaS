import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3000')
    .transform((v) =>
      v
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  // Connection string for the restricted `nexus_app` role (never the owner/admin account).
  DATABASE_URL: z.string().url(),

  // --- Authentication ---
  /** Signs access tokens. Use a long random value in production: `openssl rand -base64 48`. */
  JWT_ACCESS_SECRET: z.string().min(32, 'must be at least 32 characters'),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  /** Defaults to true in production. Set "false" only for plain-http local development. */
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  LOGIN_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  LOCKOUT_MINUTES: z.coerce.number().int().positive().default(15),
  /** Public URL of the web app; used to build the links in emails. */
  APP_URL: z.string().url().default('http://localhost:3000'),
  /**
   * Encrypts two-factor secrets in the database. Set a dedicated long random value in production
   * (changing it disables everyone's two-factor). Falls back to JWT_ACCESS_SECRET when unset.
   */
  MFA_ENCRYPTION_KEY: z.string().min(32).optional(),
  /** Number of reverse proxies in front of the API (Render, Vercel rewrites): 1 in production. */
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
});

export type Env = z.infer<typeof envSchema>;

/** Validates process.env once at startup so the app fails fast on bad configuration. */
export function validateEnv(config: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return parsed.data;
}
