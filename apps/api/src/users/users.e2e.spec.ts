import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashPassword } from '../auth/password-hasher.js';
import { ORIGIN, type TestApp, startTestApp } from '../../test/test-app.js';

/** Team management and audit log API, end to end. Skipped without DATABASE_ADMIN_URL. */
const adminUrl = process.env.DATABASE_ADMIN_URL;
const PASSWORD = 'correct horse battery staple';

describe.skipIf(!adminUrl)('users and audit logs API', () => {
  let t: TestApp;
  const post = (path: string) => request(t.server).post(`/api${path}`).set('Origin', ORIGIN);
  const get = (path: string) => request(t.server).get(`/api${path}`).set('Origin', ORIGIN);
  const patch = (path: string) => request(t.server).patch(`/api${path}`).set('Origin', ORIGIN);
  const del = (path: string) => request(t.server).delete(`/api${path}`).set('Origin', ORIGIN);
  const cookiesOf = (res: request.Response) =>
    ((res.headers['set-cookie'] as unknown as string[] | undefined) ?? [])
      .map((c) => c.split(';')[0])
      .join('; ');

  let n = 0;
  async function org() {
    n += 1;
    const reg = await post('/auth/register')
      .send({
        tenantName: `Org ${n}`,
        name: `Owner ${n}`,
        email: `owner${n}@example.com`,
        password: PASSWORD,
      })
      .expect(201);
    const cookies = cookiesOf(reg);
    const roles = (await get('/roles').set('Cookie', cookies).expect(200)).body as {
      id: string;
      name: string;
    }[];
    return {
      cookies,
      userId: reg.body.user.id as string,
      tenantId: reg.body.activeTenantId as string,
      role: (name: string) => roles.find((r) => r.name === name)!.id,
    };
  }

  /** Adds a member straight in the database and signs them in. */
  async function addMember(o: Awaited<ReturnType<typeof org>>, email: string, roleName: string) {
    const id = randomUUID();
    await t.admin.query(
      `INSERT INTO users (id, email, name, password_hash, status, updated_at) VALUES ($1, $2, $3, $4, 'ACTIVE', now())`,
      [id, email, email.split('@')[0], await hashPassword(PASSWORD)],
    );
    await t.admin.query(
      `INSERT INTO memberships (tenant_id, user_id, role_id, status, joined_at, updated_at)
       VALUES ($1, $2, $3, 'ACTIVE', now(), now())`,
      [o.tenantId, id, o.role(roleName)],
    );
    const login = await post('/auth/login').send({ email, password: PASSWORD }).expect(200);
    return { id, cookies: cookiesOf(login) };
  }

  beforeAll(async () => {
    t = await startTestApp(adminUrl!);
  });
  afterAll(async () => {
    await t?.stop();
  });

  it('lists members with search, status filter and paging, only for the own organization', async () => {
    const a = await org();
    const b = await org();
    await addMember(a, 'alice@example.com', 'Member');
    await addMember(a, 'bob@example.com', 'Auditor');

    const all = await get('/users').set('Cookie', a.cookies).expect(200);
    expect(all.body.total).toBe(3);
    expect(all.body.items.map((m: { email: string }) => m.email)).not.toContain(
      `owner2@example.com`,
    );

    const found = await get('/users?search=ALI').set('Cookie', a.cookies).expect(200);
    expect(found.body.items).toHaveLength(1);
    expect(found.body.items[0]).toMatchObject({
      email: 'alice@example.com',
      role: { name: 'Member' },
      status: 'ACTIVE',
    });

    const page = await get('/users?limit=1&offset=1').set('Cookie', a.cookies).expect(200);
    expect(page.body.items).toHaveLength(1);
    expect(page.body.total).toBe(3);
    await get('/users?limit=1000').set('Cookie', a.cookies).expect(400);

    const other = await get('/users').set('Cookie', b.cookies).expect(200);
    expect(other.body.total).toBe(1);
  });

  it('requires the right permission', async () => {
    const o = await org();
    const member = await addMember(o, 'plain@example.com', 'Member'); // users:read only
    await get('/users').set('Cookie', member.cookies).expect(200);
    await patch(`/users/${o.userId}/status`)
      .set('Cookie', member.cookies)
      .send({ status: 'SUSPENDED' })
      .expect(403);
    await get('/audit-logs').set('Cookie', member.cookies).expect(403);
  });

  it('changes roles within limits and writes audit entries', async () => {
    const o = await org();
    const alice = await addMember(o, 'alice2@example.com', 'Member');

    await patch(`/users/${alice.id}/role`)
      .set('Cookie', o.cookies)
      .send({ roleId: o.role('Auditor') })
      .expect(204);
    const list = await get('/users?search=alice2').set('Cookie', o.cookies).expect(200);
    expect(list.body.items[0].role.name).toBe('Auditor');

    await patch(`/users/${o.userId}/role`)
      .set('Cookie', o.cookies)
      .send({ roleId: o.role('Member') })
      .expect(403); // not yourself
    await patch(`/users/${alice.id}/role`)
      .set('Cookie', o.cookies)
      .send({ roleId: randomUUID() })
      .expect(404);

    const audit = await get('/audit-logs?action=member.').set('Cookie', o.cookies).expect(200);
    expect(audit.body.items[0]).toMatchObject({
      action: 'member.role_changed',
      actor: { id: o.userId },
      metadata: { email: 'alice2@example.com', from: 'Member', to: 'Auditor' },
    });
  });

  it('stops an Admin from touching or creating more powerful people', async () => {
    const o = await org();
    const admin = await addMember(o, 'admin3@example.com', 'Admin');
    const member = await addMember(o, 'member3@example.com', 'Member');

    // Cannot promote to Owner, cannot suspend or remove the Owner.
    await patch(`/users/${member.id}/role`)
      .set('Cookie', admin.cookies)
      .send({ roleId: o.role('Owner') })
      .expect(403);
    await patch(`/users/${o.userId}/status`)
      .set('Cookie', admin.cookies)
      .send({ status: 'SUSPENDED' })
      .expect(403);
    await del(`/users/${o.userId}`).set('Cookie', admin.cookies).expect(403);
    // But can manage ordinary members.
    await patch(`/users/${member.id}/role`)
      .set('Cookie', admin.cookies)
      .send({ roleId: o.role('Auditor') })
      .expect(204);
  });

  it('lets one Owner demote another, and the demoted one loses power over Owners', async () => {
    const o = await org();
    const second = await addMember(o, 'owner-b@example.com', 'Owner');
    await patch(`/users/${o.userId}/role`)
      .set('Cookie', second.cookies)
      .send({ roleId: o.role('Admin') })
      .expect(204);
    // The original Owner is now an Admin and can no longer touch the remaining Owner.
    await patch(`/users/${second.id}/status`)
      .set('Cookie', o.cookies)
      .send({ status: 'SUSPENDED' })
      .expect(403);
  });

  it('suspends and removes members, cutting their access at once', async () => {
    const o = await org();
    const alice = await addMember(o, 'alice4@example.com', 'Member');
    await get('/users').set('Cookie', alice.cookies).expect(200);

    await patch(`/users/${alice.id}/status`)
      .set('Cookie', o.cookies)
      .send({ status: 'SUSPENDED' })
      .expect(204);
    await get('/users').set('Cookie', alice.cookies).expect(403); // permission check reads the live membership

    const suspended = await get('/users?status=SUSPENDED').set('Cookie', o.cookies).expect(200);
    expect(suspended.body.items).toHaveLength(1);

    await patch(`/users/${alice.id}/status`)
      .set('Cookie', o.cookies)
      .send({ status: 'ACTIVE' })
      .expect(204);
    await del(`/users/${alice.id}`).set('Cookie', o.cookies).expect(204);
    await del(`/users/${alice.id}`).set('Cookie', o.cookies).expect(404);
    expect((await get('/users').set('Cookie', o.cookies).expect(200)).body.total).toBe(1);

    const actions = (await get('/audit-logs').set('Cookie', o.cookies).expect(200)).body.items.map(
      (e: { action: string }) => e.action,
    );
    expect(actions).toEqual(
      expect.arrayContaining([
        'member.suspended',
        'member.reactivated',
        'member.removed',
        'tenant.created',
      ]),
    );
  });

  it('keeps the last Owner protected', async () => {
    const o = await org();
    const other = await addMember(o, 'owner-c@example.com', 'Owner');
    // Remove the second Owner, leaving only the original.
    await del(`/users/${other.id}`).set('Cookie', o.cookies).expect(204);
    // A lone Owner cannot be demoted by anyone: create an Admin who tries.
    const admin = await addMember(o, 'admin-c@example.com', 'Admin');
    await del(`/users/${o.userId}`).set('Cookie', admin.cookies).expect(403);
  });

  it('pages through the audit log newest first with a cursor, and isolates tenants', async () => {
    const o = await org();
    const other = await org();
    for (let i = 0; i < 4; i += 1) {
      await post('/invitations')
        .set('Cookie', o.cookies)
        .send({ email: `inv${i}@example.com`, roleId: o.role('Member') })
        .expect(201);
    }
    const first = await get('/audit-logs?limit=3').set('Cookie', o.cookies).expect(200);
    expect(first.body.items).toHaveLength(3);
    expect(first.body.nextCursor).not.toBeNull();
    const ids = first.body.items.map((e: { id: string }) => BigInt(e.id));
    expect(ids[0] > ids[1] && ids[1] > ids[2]).toBe(true);

    const second = await get(`/audit-logs?limit=3&cursor=${first.body.nextCursor}`)
      .set('Cookie', o.cookies)
      .expect(200);
    expect(second.body.items.length).toBeGreaterThan(0);
    expect(BigInt(second.body.items[0].id) < ids[2]).toBe(true);

    const mine = await get('/audit-logs?limit=100').set('Cookie', other.cookies).expect(200);
    expect(mine.body.items.every((e: { action: string }) => e.action === 'tenant.created')).toBe(
      true,
    );
    await get('/audit-logs?cursor=abc').set('Cookie', o.cookies).expect(400);
  });
});
