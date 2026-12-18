import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

/**
 * Creates (or updates) the restricted `nexus_app` login role the API connects as.
 *
 * Why a separate role: PostgreSQL superusers and BYPASSRLS roles skip row-level security, and the
 * table owner skips it unless forced. The API must never connect as either, so tenant isolation
 * holds even if application code has a bug. Safe to run repeatedly.
 */
export async function provisionAppRole(client: pg.Client, password: string): Promise<void> {
  await client.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nexus_app') THEN
        CREATE ROLE nexus_app LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
      END IF;
    END
    $$;
  `);
  // Enforce the safety flags on EVERY run, so an existing role can never keep BYPASSRLS or
  // superuser. ALTER ROLE cannot take bind parameters, so the password is escaped as a literal.
  await client.query(
    `ALTER ROLE nexus_app WITH LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE PASSWORD ${client.escapeLiteral(password)}`,
  );
}

async function main() {
  const adminUrl = process.env.DATABASE_ADMIN_URL;
  const password = process.env.APP_DB_PASSWORD;
  if (!adminUrl || !password) {
    throw new Error('DATABASE_ADMIN_URL and APP_DB_PASSWORD must be set (see .env.example).');
  }
  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  try {
    await provisionAppRole(client, password);
    console.log('Role nexus_app is ready.');
  } finally {
    await client.end();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await main();
}
