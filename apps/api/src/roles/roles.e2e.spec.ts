import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ORIGIN, type TestApp, startTestApp } from '../../test/test-app.js';
import { hashPassword } from '../auth/password-hasher.js';

/** Custom roles API, end to end. Skipped without DATABASE_ADMIN_URL. */
const adminUrl = process.env.DATABASE_ADMIN_URL;
const PASSWORD = 'correct horse battery staple';

describe.skipIf(!adminUrl)('roles API', () => {
  let t: TestApp;
  const send = (m: 'get' | 'post' | 'put' | 'delete', path: string) =>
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
        tenantName: `Org ${n}`,
        name: `Owner ${n}`,
        email: `roleowner${n}@example.com`,
        password: PASSWORD,
      })
      .expect(201);
    const cookies = cookiesOf(reg);
    const roles = (await send('get', '/roles').set('Cookie', cookies).expect(200)).body as {
      id: string;
      name: string;
    }[];
    return {
      cookies,
      userId: reg.body.user.id as string,
      tenantId: reg.body.activeTenantId as string,
      roleId: (name: string) => roles.find((r) => r.name === name)!.id,
    };
  }
  async function addMember(o: Awaited<ReturnType<typeof org>>, email: string, roleId: string) {
    const id = randomUUID();
    await t.admin.query(
      `INSERT INTO users (id, email, name, password_hash, status, updated_at) VALUES ($1, $2, $3, $4, 'ACTIVE', now())`,
      [id, email, email.split('@')[0], await hashPassword(PASSWORD)],
    );
    await t.admin.query(
      `INSERT INTO memberships (tenant_id, user_id, role_id, status, joined_at, updated_at) VALUES ($1, $2, $3, 'ACTIVE', now(), now())`,
      [o.tenantId, id, roleId],
    );
    const login = await send('post', '/auth/login').send({ email, password: PASSWORD }).expect(200);
    return { id, cookies: cookiesOf(login) };
  }

  beforeAll(async () => {
    t = await startTestApp(adminUrl!);
  });
  afterAll(async () => {
    await t?.stop();
  });

  it('lists roles with member counts and the permission catalog', async () => {
    const o = await org();
    const roles = (await send('get', '/roles').set('Cookie', o.cookies).expect(200)).body;
    expect(roles.find((r: { name: string }) => r.name === 'Owner')).toMatchObject({
      isSystem: true,
      memberCount: 1,
    });
    const catalog = (await send('get', '/roles/permissions').set('Cookie', o.cookies).expect(200))
      .body;
    expect(catalog.map((p: { key: string }) => p.key)).toContain('users:read');
  });

  it('creates, edits and deletes a custom role, with audit entries', async () => {
    const o = await org();
    const created = await send('post', '/roles')
      .set('Cookie', o.cookies)
      .send({
        name: 'Support',
        description: 'Help desk',
        permissions: ['users:read', 'crm:write', 'users:read'],
      })
      .expect(201);
    expect(created.body).toMatchObject({
      name: 'Support',
      isSystem: false,
      memberCount: 0,
      permissions: ['crm:write', 'users:read'],
    });

    await send('put', `/roles/${created.body.id}`)
      .set('Cookie', o.cookies)
      .send({ name: 'Support L2', description: '', permissions: ['users:read'] })
      .expect(200);
    await send('delete', `/roles/${created.body.id}`).set('Cookie', o.cookies).expect(204);
    await send('delete', `/roles/${created.body.id}`).set('Cookie', o.cookies).expect(404);

    const audit = (
      await send('get', '/audit-logs?action=role.').set('Cookie', o.cookies).expect(200)
    ).body.items.map((e: { action: string }) => e.action);
    expect(audit).toEqual(['role.deleted', 'role.updated', 'role.created']);
  });

  it('validates input and protects built-in roles', async () => {
    const o = await org();
    await send('post', '/roles')
      .set('Cookie', o.cookies)
      .send({ name: 'Bad', permissions: ['nope:nope'] })
      .expect(400);
    await send('post', '/roles')
      .set('Cookie', o.cookies)
      .send({ name: 'Root', permissions: ['*'] })
      .expect(400); // "*" is Owner-only
    await send('post', '/roles')
      .set('Cookie', o.cookies)
      .send({ name: 'Admin', permissions: [] })
      .expect(409); // duplicate name
    await send('put', `/roles/${o.roleId('Member')}`)
      .set('Cookie', o.cookies)
      .send({ name: 'Member', permissions: [] })
      .expect(403);
    await send('delete', `/roles/${o.roleId('Owner')}`)
      .set('Cookie', o.cookies)
      .expect(403);
  });

  it('refuses to delete a role that still has members', async () => {
    const o = await org();
    const role = (
      await send('post', '/roles')
        .set('Cookie', o.cookies)
        .send({ name: 'Temp', permissions: ['users:read'] })
        .expect(201)
    ).body;
    await addMember(o, 'temp-user@example.com', role.id);
    await send('delete', `/roles/${role.id}`).set('Cookie', o.cookies).expect(409);
    expect(
      (await send('get', '/roles').set('Cookie', o.cookies).expect(200)).body.find(
        (r: { id: string }) => r.id === role.id,
      ).memberCount,
    ).toBe(1);
  });

  it('never lets someone create or edit a role above their own access', async () => {
    const o = await org();
    const admin = await addMember(o, 'role-admin@example.com', o.roleId('Admin'));
    // Admin holds users:write etc. but not "*"; a role with finance:read is within the Admin's set now.
    await send('post', '/roles')
      .set('Cookie', admin.cookies)
      .send({ name: 'Ok', permissions: ['finance:read'] })
      .expect(201);

    // A powerful custom role created by the Owner cannot be edited or deleted by someone weaker.
    const owner = (
      await send('post', '/roles')
        .set('Cookie', o.cookies)
        .send({ name: 'Weak', permissions: ['users:read'] })
        .expect(201)
    ).body;
    await t.admin.query(`UPDATE roles SET permissions = ARRAY['*'] WHERE id = $1`, [owner.id]);
    await send('put', `/roles/${owner.id}`)
      .set('Cookie', admin.cookies)
      .send({ name: 'Weak', permissions: [] })
      .expect(403);
    await send('delete', `/roles/${owner.id}`).set('Cookie', admin.cookies).expect(403);
  });

  it('requires roles:write to change roles', async () => {
    const o = await org();
    const member = await addMember(o, 'plain-role@example.com', o.roleId('Member'));
    await send('post', '/roles')
      .set('Cookie', member.cookies)
      .send({ name: 'X', permissions: [] })
      .expect(403);
  });
});
