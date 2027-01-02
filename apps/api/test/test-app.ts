import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import pg from 'pg';
import { provisionAppRole } from '../scripts/provision-roles.js';

export const ORIGIN = 'http://localhost:5173';
// The role is shared by the whole cluster, so use the developer's own password: a different one
// here would stop their running app from logging in to the database after `npm test`.
const APP_PASSWORD = process.env.APP_DB_PASSWORD || 'test_app_password';

function withDatabase(url: string, database: string, user?: string, password?: string) {
  const u = new URL(url);
  u.pathname = `/${database}`;
  if (user) u.username = user;
  if (password) u.password = password;
  return u.toString();
}

export interface TestApp {
  app: INestApplication;
  server: ReturnType<INestApplication['getHttpServer']>;
  /** Owner connection to the throwaway database, for arranging test data. */
  admin: pg.Client;
  stop: () => Promise<void>;
}

/** Boots the real Nest app on a throwaway database created from the real migration files. */
export async function startTestApp(adminUrl: string): Promise<TestApp> {
  const dbName = `nexus_e2e_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const maintenance = new pg.Client({ connectionString: withDatabase(adminUrl, 'postgres') });
  await maintenance.connect();
  await provisionAppRole(maintenance, APP_PASSWORD);
  await maintenance.query(`CREATE DATABASE ${dbName}`);
  await maintenance.end();

  const admin = new pg.Client({ connectionString: withDatabase(adminUrl, dbName) });
  await admin.connect();
  const migrationsDir = join(import.meta.dirname, '../prisma/migrations');
  for (const folder of readdirSync(migrationsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()) {
    await admin.query(readFileSync(join(migrationsDir, folder, 'migration.sql'), 'utf8'));
  }

  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = withDatabase(adminUrl, dbName, 'nexus_app', APP_PASSWORD);
  process.env.JWT_ACCESS_SECRET = 'test-secret-test-secret-test-secret-123456';
  process.env.CORS_ORIGINS = ORIGIN;
  process.env.COOKIE_SECURE = 'false';

  const { Test } = await import('@nestjs/testing');
  const { AppModule } = await import('../src/app.module.js');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  app.setGlobalPrefix('api');
  app.useBodyParser('json', { limit: '1mb' });
  app.use(cookieParser());
  await app.init();

  return {
    app,
    server: app.getHttpServer(),
    admin,
    stop: async () => {
      await app.close();
      await admin.end();
      const m = new pg.Client({ connectionString: withDatabase(adminUrl, 'postgres') });
      await m.connect();
      await m.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
      await m.end();
    },
  };
}
