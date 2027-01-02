import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { provisionAppRole } from '../../scripts/provision-roles.js';
import { hashPassword } from './password-hasher.js';

/**
 * End-to-end tests of the auth API against a real PostgreSQL (throwaway database, real migrations,
 * restricted nexus_app role). Skipped unless DATABASE_ADMIN_URL is set, like the RLS tests.
 */
const adminUrl = process.env.DATABASE_ADMIN_URL;
// Same password as development: the role is cluster-wide (see test/test-app.ts).
const APP_PASSWORD = process.env.APP_DB_PASSWORD || 'test_app_password';
const ORIGIN = 'http://localhost:5173';
const PASSWORD = 'correct horse battery staple';

function withDatabase(url: string, database: string, user?: string, password?: string) {
  const u = new URL(url);
  u.pathname = `/${database}`;
  if (user) u.username = user;
  if (password) u.password = password;
  return u.toString();
}

describe.skipIf(!adminUrl)('auth API', () => {
  const dbName = `nexus_auth_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
  let admin: pg.Client;
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;

  const api = () => request(server);
  const post = (path: string) => api().post(`/api${path}`).set('Origin', ORIGIN);
  const get = (path: string) => api().get(`/api${path}`).set('Origin', ORIGIN);

  let counter = 0;
  const register = (overrides: Record<string, string> = {}) => {
    counter += 1;
    return post('/auth/register').send({
      tenantName: `Test Org ${counter}`,
      name: `Tester ${counter}`,
      email: `tester${counter}@example.com`,
      password: PASSWORD,
      ...overrides,
    });
  };

  const cookiesOf = (res: request.Response): string[] => {
    const header = res.headers['set-cookie'] as unknown as string[] | string | undefined;
    return Array.isArray(header) ? header : header ? [header] : [];
  };
  const cookieValue = (res: request.Response, name: string): string | undefined => {
    const line = cookiesOf(res).find((c) => c.startsWith(`${name}=`));
    return line?.split(';')[0].slice(name.length + 1);
  };
  const asCookies = (res: request.Response) =>
    cookiesOf(res)
      .map((c) => c.split(';')[0])
      .join('; ');

  beforeAll(async () => {
    const maintenance = new pg.Client({ connectionString: withDatabase(adminUrl!, 'postgres') });
    await maintenance.connect();
    await provisionAppRole(maintenance, APP_PASSWORD);
    await maintenance.query(`CREATE DATABASE ${dbName}`);
    await maintenance.end();

    admin = new pg.Client({ connectionString: withDatabase(adminUrl!, dbName) });
    await admin.connect();
    const migrationsDir = join(import.meta.dirname, '../../prisma/migrations');
    for (const folder of readdirSync(migrationsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort()) {
      await admin.query(readFileSync(join(migrationsDir, folder, 'migration.sql'), 'utf8'));
    }

    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = withDatabase(adminUrl!, dbName, 'nexus_app', APP_PASSWORD);
    process.env.JWT_ACCESS_SECRET = 'test-secret-test-secret-test-secret-123456';
    process.env.CORS_ORIGINS = ORIGIN;
    process.env.COOKIE_SECURE = 'false';

    const { Test } = await import('@nestjs/testing');
    const { AppModule } = await import('../app.module.js');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    await app.init();
    server = app.getHttpServer();
  });

  afterAll(async () => {
    await app?.close();
    await admin?.end();
    const maintenance = new pg.Client({ connectionString: withDatabase(adminUrl!, 'postgres') });
    await maintenance.connect();
    await maintenance.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
    await maintenance.end();
  });

  it('keeps the health check public', async () => {
    await api().get('/api/health').expect(200);
  });

  it('registers an organization owner and sets httpOnly cookies', async () => {
    const res = await register().expect(201);
    expect(res.body.user.email).toBe('tester1@example.com');
    expect(res.body.tenants).toHaveLength(1);
    expect(res.body.activeTenantId).toBe(res.body.tenants[0].id);
    expect(res.body.permissions).toEqual(['*']);
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);

    const lines = cookiesOf(res);
    expect(lines).toHaveLength(2);
    for (const line of lines) expect(line).toMatch(/HttpOnly/i);
    expect(lines.find((l) => l.startsWith('nexus_rt='))).toMatch(/Path=\/api\/auth/);
  });

  it('rejects duplicate emails and weak passwords', async () => {
    await register({ email: 'dup@example.com' }).expect(201);
    await register({ email: 'DUP@example.com' }).expect(409);
    await register({ password: 'short' }).expect(400);
  });

  it('requires authentication on protected routes', async () => {
    await get('/auth/me').expect(401);
    await get('/roles').expect(401);
    await get('/auth/me').set('Cookie', 'nexus_at=not-a-token').expect(401);
  });

  it('returns the session for /auth/me with a valid cookie', async () => {
    const reg = await register().expect(201);
    const me = await get('/auth/me').set('Cookie', asCookies(reg)).expect(200);
    expect(me.body.user.id).toBe(reg.body.user.id);
    expect(me.body.permissions).toEqual(['*']);
  });

  it('logs in with a generic error for wrong password and unknown email', async () => {
    await register({ email: 'login@example.com' }).expect(201);
    const wrong = await post('/auth/login').send({
      email: 'login@example.com',
      password: 'nope-nope-nope',
    });
    const unknown = await post('/auth/login').send({
      email: 'ghost@example.com',
      password: 'nope-nope-nope',
    });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
    await post('/auth/login').send({ email: 'login@example.com', password: PASSWORD }).expect(200);
  });

  it('locks the account after repeated failures, even for the right password', async () => {
    await register({ email: 'lock@example.com' }).expect(201);
    for (let i = 0; i < 5; i += 1) {
      await post('/auth/login')
        .send({ email: 'lock@example.com', password: 'wrong-wrong-wrong' })
        .expect(401);
    }
    await post('/auth/login').send({ email: 'lock@example.com', password: PASSWORD }).expect(429);
  });

  it('rotates refresh tokens and revokes the family when an old one is replayed', async () => {
    const reg = await register().expect(201);
    const first = cookieValue(reg, 'nexus_rt')!;

    const rotated = await post('/auth/refresh').set('Cookie', `nexus_rt=${first}`).expect(200);
    const second = cookieValue(rotated, 'nexus_rt')!;
    expect(second).not.toBe(first);

    // Replaying the already-used token is treated as theft...
    await post('/auth/refresh').set('Cookie', `nexus_rt=${first}`).expect(401);
    // ...so the newest token from the same family stops working too.
    await post('/auth/refresh').set('Cookie', `nexus_rt=${second}`).expect(401);
  });

  it('logout revokes the session', async () => {
    const reg = await register().expect(201);
    const cookies = asCookies(reg);
    await post('/auth/logout').set('Cookie', cookies).expect(204);
    await get('/auth/me').set('Cookie', cookies).expect(401);
    await post('/auth/refresh').set('Cookie', cookies).expect(401);
  });

  it('blocks state-changing requests from foreign origins', async () => {
    await api()
      .post('/api/auth/login')
      .set('Origin', 'https://evil.example')
      .send({ email: 'x@example.com', password: 'whatever-whatever' })
      .expect(403);
    await api()
      .post('/api/auth/login')
      .set('Sec-Fetch-Site', 'cross-site')
      .send({ email: 'x@example.com', password: 'whatever-whatever' })
      .expect(403);
  });

  it('enforces permissions per role', async () => {
    const reg = await register().expect(201);
    const owner = asCookies(reg);
    const roles = await get('/roles').set('Cookie', owner).expect(200);
    expect(roles.body.map((r: { name: string }) => r.name)).toEqual([
      'Admin',
      'Auditor',
      'Member',
      'Owner',
    ]);

    // Add a Member to the owner's organization directly in the database.
    const tenantId = reg.body.activeTenantId as string;
    const memberId = randomUUID();
    const hash = await hashPassword(PASSWORD);
    await admin.query(
      `INSERT INTO users (id, email, name, password_hash, status, updated_at) VALUES ($1, 'member@example.com', 'Member', $2, 'ACTIVE', now())`,
      [memberId, hash],
    );
    await admin.query(
      `INSERT INTO memberships (tenant_id, user_id, role_id, status, updated_at)
       SELECT $1, $2, id, 'ACTIVE', now() FROM roles WHERE tenant_id = $1 AND name = 'Member'`,
      [tenantId, memberId],
    );
    const login = await post('/auth/login')
      .send({ email: 'member@example.com', password: PASSWORD })
      .expect(200);
    expect(login.body.activeTenantId).toBe(tenantId);
    await get('/roles').set('Cookie', asCookies(login)).expect(403);
  });

  it('lets users switch only between organizations they belong to', async () => {
    const a = await register().expect(201);
    const b = await register().expect(201);
    const cookies = asCookies(a);

    await post('/auth/switch-tenant')
      .set('Cookie', cookies)
      .send({ tenantId: b.body.activeTenantId })
      .expect(403);

    // Give user A a second membership, then switching works and persists across /me.
    await admin.query(
      `INSERT INTO memberships (tenant_id, user_id, role_id, status, updated_at)
       SELECT $1, $2, id, 'ACTIVE', now() FROM roles WHERE tenant_id = $1 AND name = 'Admin'`,
      [b.body.activeTenantId, a.body.user.id],
    );
    const login = await post('/auth/login')
      .send({ email: a.body.user.email, password: PASSWORD })
      .expect(200);
    expect(login.body.activeTenantId).toBeNull(); // two organizations: the user must choose
    expect(login.body.tenants).toHaveLength(2);

    const switched = await post('/auth/switch-tenant')
      .set('Cookie', asCookies(login))
      .send({ tenantId: b.body.activeTenantId })
      .expect(200);
    expect(switched.body.activeTenantId).toBe(b.body.activeTenantId);
    expect(switched.body.permissions).toContain('roles:read');
    expect(switched.body.permissions).not.toContain('*');
    const me = await get('/auth/me').set('Cookie', asCookies(login)).expect(200);
    expect(me.body.activeTenantId).toBe(b.body.activeTenantId);
  });
});
