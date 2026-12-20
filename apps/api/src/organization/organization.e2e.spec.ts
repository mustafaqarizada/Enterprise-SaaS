import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ORIGIN, type TestApp, startTestApp } from '../../test/test-app.js';
import { hashPassword } from '../auth/password-hasher.js';

/** Organization settings API, end to end. Skipped without DATABASE_ADMIN_URL. */
const adminUrl = process.env.DATABASE_ADMIN_URL;
const PASSWORD = 'correct horse battery staple';

describe.skipIf(!adminUrl)('organization API', () => {
  let t: TestApp;
  const send = (m: 'get' | 'post' | 'patch', path: string) =>
    request(t.server)[m](`/api${path}`).set('Origin', ORIGIN);
  const cookiesOf = (res: request.Response) =>
    ((res.headers['set-cookie'] as unknown as string[] | undefined) ?? [])
      .map((c) => c.split(';')[0])
      .join('; ');

  let n = 0;
  async function org() {
    n += 1;
    const reg = await send('post', '/auth/register')
      .send({
        tenantName: `Settings Org ${n}`,
        name: `Owner ${n}`,
        email: `orgowner${n}@example.com`,
        password: PASSWORD,
      })
      .expect(201);
    return { cookies: cookiesOf(reg), tenantId: reg.body.activeTenantId as string };
  }

  beforeAll(async () => {
    t = await startTestApp(adminUrl!);
  });
  afterAll(async () => {
    await t?.stop();
  });

  it('shows the own organization to any member', async () => {
    const o = await org();
    const res = await send('get', '/organization').set('Cookie', o.cookies).expect(200);
    expect(res.body).toMatchObject({
      id: o.tenantId,
      name: expect.stringContaining('Settings Org'),
      plan: 'starter',
      memberCount: 1,
    });
  });

  it('renames with settings:write, writes an audit entry, and ignores plan or region', async () => {
    const o = await org();
    const res = await send('patch', '/organization')
      .set('Cookie', o.cookies)
      .send({ name: '  Renamed Inc.  ', plan: 'enterprise', region: 'eu-west-1' })
      .expect(200);
    expect(res.body).toMatchObject({ name: 'Renamed Inc.', plan: 'starter', region: 'us-east-1' });

    // Same name again: no second audit entry.
    await send('patch', '/organization')
      .set('Cookie', o.cookies)
      .send({ name: 'Renamed Inc.' })
      .expect(200);
    const audit = (
      await send('get', '/audit-logs?action=tenant.updated').set('Cookie', o.cookies).expect(200)
    ).body.items;
    expect(audit).toHaveLength(1);
    expect(audit[0].action).toBe('tenant.updated');
  });

  it('validates the name and requires settings:write', async () => {
    const o = await org();
    await send('patch', '/organization').set('Cookie', o.cookies).send({ name: 'x' }).expect(400);

    const roleId = (
      await t.admin.query(`SELECT id FROM roles WHERE tenant_id = $1 AND name = 'Member'`, [
        o.tenantId,
      ])
    ).rows[0].id as string;
    const email = `orgmember${n}@example.com`;
    const userId = randomUUID();
    await t.admin.query(
      `INSERT INTO users (id, email, name, password_hash, status, updated_at) VALUES ($1, $2, 'Member', $3, 'ACTIVE', now())`,
      [userId, email, await hashPassword(PASSWORD)],
    );
    await t.admin.query(
      `INSERT INTO memberships (tenant_id, user_id, role_id, status, joined_at, updated_at) VALUES ($1, $2, $3, 'ACTIVE', now(), now())`,
      [o.tenantId, userId, roleId],
    );
    const login = await send('post', '/auth/login').send({ email, password: PASSWORD }).expect(200);
    const member = cookiesOf(login);
    await send('get', '/organization').set('Cookie', member).expect(200);
    await send('patch', '/organization').set('Cookie', member).send({ name: 'Hacked' }).expect(403);
  });

  it('never touches another organization', async () => {
    const a = await org();
    const b = await org();
    await send('patch', '/organization')
      .set('Cookie', a.cookies)
      .send({ name: 'Only A Changes' })
      .expect(200);
    const seenByB = await send('get', '/organization').set('Cookie', b.cookies).expect(200);
    expect(seenByB.body.id).toBe(b.tenantId);
    expect(seenByB.body.name).not.toBe('Only A Changes');
  });
});
