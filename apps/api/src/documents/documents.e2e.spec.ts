import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ORIGIN, type TestApp, startTestApp } from '../../test/test-app.js';
import { hashPassword } from '../auth/password-hasher.js';

/** Documents API, end to end. Skipped without DATABASE_ADMIN_URL. */
const adminUrl = process.env.DATABASE_ADMIN_URL;
const PASSWORD = 'correct horse battery staple';

describe.skipIf(!adminUrl)('documents API', () => {
  let t: TestApp;
  const send = (m: 'get' | 'post' | 'patch' | 'delete', path: string) =>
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
        tenantName: `Docs Org ${n}`,
        name: `Owner ${n}`,
        email: `docowner${n}@example.com`,
        password: PASSWORD,
      })
      .expect(201);
    return { cookies: cookiesOf(reg), tenantId: reg.body.activeTenantId as string };
  }
  async function member(o: Awaited<ReturnType<typeof org>>, roleName: string) {
    const roleId = (
      await t.admin.query(`SELECT id FROM roles WHERE tenant_id = $1 AND name = $2`, [
        o.tenantId,
        roleName,
      ])
    ).rows[0].id as string;
    const id = randomUUID();
    const email = `doc-${roleName.toLowerCase()}-${id.slice(0, 8)}@example.com`;
    await t.admin.query(
      `INSERT INTO users (id, email, name, password_hash, status, updated_at) VALUES ($1, $2, $3, $4, 'ACTIVE', now())`,
      [id, email, roleName, await hashPassword(PASSWORD)],
    );
    await t.admin.query(
      `INSERT INTO memberships (tenant_id, user_id, role_id, status, joined_at, updated_at) VALUES ($1, $2, $3, 'ACTIVE', now(), now())`,
      [o.tenantId, id, roleId],
    );
    const login = await send('post', '/auth/login').send({ email, password: PASSWORD }).expect(200);
    return { cookies: cookiesOf(login) };
  }

  beforeAll(async () => {
    t = await startTestApp(adminUrl!);
  });
  afterAll(async () => {
    await t?.stop();
  });

  it('creates, reads, edits and deletes a document; audit entries never contain the text', async () => {
    const o = await org();
    const created = await send('post', '/documents')
      .set('Cookie', o.cookies)
      .send({ title: 'Security policy', category: 'POLICY', body: 'Top secret wording.' })
      .expect(201);
    expect(created.body).toMatchObject({
      title: 'Security policy',
      category: 'POLICY',
      status: 'DRAFT',
      body: 'Top secret wording.',
    });
    expect(created.body.authorName).toMatch(/^Owner \d+$/);
    const id = created.body.id as string;

    const patched = await send('patch', `/documents/${id}`)
      .set('Cookie', o.cookies)
      .send({ status: 'PUBLISHED', body: 'Revised wording.' })
      .expect(200);
    expect(patched.body).toMatchObject({
      status: 'PUBLISHED',
      title: 'Security policy',
      body: 'Revised wording.',
    });
    expect((await send('get', `/documents/${id}`).set('Cookie', o.cookies)).body.body).toBe(
      'Revised wording.',
    );

    await send('delete', `/documents/${id}`).set('Cookie', o.cookies).expect(204);
    await send('get', `/documents/${id}`).set('Cookie', o.cookies).expect(404);

    const audit = (
      await send('get', '/audit-logs?action=document.').set('Cookie', o.cookies).expect(200)
    ).body.items;
    expect(audit.map((e: { action: string }) => e.action)).toEqual([
      'document.deleted',
      'document.updated',
      'document.created',
    ]);
    expect(JSON.stringify(audit)).not.toMatch(/wording/);
  });

  it('accepts long documents (over the default 100 KB request limit) but not past the cap', async () => {
    const o = await org();
    const long = 'x'.repeat(99_000);
    const ok = await send('post', '/documents')
      .set('Cookie', o.cookies)
      .send({ title: 'Long one', body: long })
      .expect(201);
    expect(
      (await send('get', `/documents/${ok.body.id}`).set('Cookie', o.cookies)).body.body,
    ).toHaveLength(99_000);
    await send('post', '/documents')
      .set('Cookie', o.cookies)
      .send({ title: 'Too long', body: 'x'.repeat(100_001) })
      .expect(400);
  });

  it('lists metadata only, with search, filters and paging; archived are hidden unless asked', async () => {
    const o = await org();
    const add = (body: object) =>
      send('post', '/documents').set('Cookie', o.cookies).send(body).expect(201);
    await add({
      title: 'Data retention policy',
      category: 'POLICY',
      status: 'PUBLISHED',
      body: 'secret',
    });
    await add({ title: 'Vendor contract', category: 'CONTRACT' });
    await add({ title: 'Q4 report', category: 'REPORT', status: 'PUBLISHED' });
    await add({ title: 'Old policy', category: 'POLICY', status: 'ARCHIVED' });

    const all = (await send('get', '/documents').set('Cookie', o.cookies).expect(200)).body;
    expect(all.total).toBe(3);
    expect(all.items[0]).not.toHaveProperty('body');
    expect(
      (await send('get', '/documents?search=POLICY').set('Cookie', o.cookies)).body.total,
    ).toBe(1);
    expect(
      (await send('get', '/documents?category=POLICY').set('Cookie', o.cookies)).body.total,
    ).toBe(1);
    expect(
      (await send('get', '/documents?status=ARCHIVED').set('Cookie', o.cookies)).body.total,
    ).toBe(1);
    expect(
      (await send('get', '/documents?status=PUBLISHED').set('Cookie', o.cookies)).body.total,
    ).toBe(2);
    const page = await send('get', '/documents?limit=2&offset=2').set('Cookie', o.cookies);
    expect(page.body).toMatchObject({ total: 3, limit: 2, offset: 2 });
    expect(page.body.items).toHaveLength(1);
  });

  it('validates input', async () => {
    const o = await org();
    const post = (body: object) => send('post', '/documents').set('Cookie', o.cookies).send(body);
    await post({ title: 'x' }).expect(400);
    await post({ title: 'Valid title', category: 'MEMO' }).expect(400);
    await post({ title: 'Valid title', status: 'DONE' }).expect(400);
    const ok = await post({ title: 'Valid title' }).expect(201);
    await send('patch', `/documents/${ok.body.id}`).set('Cookie', o.cookies).send({}).expect(400);
    await send('patch', `/documents/${ok.body.id}`)
      .set('Cookie', o.cookies)
      .send({ title: 'a' })
      .expect(400);
  });

  it('enforces permissions: Auditor reads only, Member and Admin write', async () => {
    const o = await org();
    const doc = await send('post', '/documents')
      .set('Cookie', o.cookies)
      .send({ title: 'Shared doc' })
      .expect(201);

    const auditor = await member(o, 'Auditor');
    await send('get', '/documents').set('Cookie', auditor.cookies).expect(200);
    await send('get', `/documents/${doc.body.id}`).set('Cookie', auditor.cookies).expect(200);
    await send('post', '/documents')
      .set('Cookie', auditor.cookies)
      .send({ title: 'Nope nope' })
      .expect(403);
    await send('patch', `/documents/${doc.body.id}`)
      .set('Cookie', auditor.cookies)
      .send({ title: 'Hacked' })
      .expect(403);
    await send('delete', `/documents/${doc.body.id}`).set('Cookie', auditor.cookies).expect(403);

    for (const role of ['Member', 'Admin']) {
      const m = await member(o, role);
      await send('get', '/documents').set('Cookie', m.cookies).expect(200); // write implies read
      await send('post', '/documents')
        .set('Cookie', m.cookies)
        .send({ title: `By ${role}` })
        .expect(201);
    }
  });

  it("never shows or touches another organization's documents", async () => {
    const a = await org();
    const b = await org();
    const doc = await send('post', '/documents')
      .set('Cookie', a.cookies)
      .send({ title: 'Only A', body: 'private' })
      .expect(201);
    expect((await send('get', '/documents').set('Cookie', b.cookies)).body.total).toBe(0);
    await send('get', `/documents/${doc.body.id}`).set('Cookie', b.cookies).expect(404);
    await send('patch', `/documents/${doc.body.id}`)
      .set('Cookie', b.cookies)
      .send({ title: 'Hijacked' })
      .expect(404);
    await send('delete', `/documents/${doc.body.id}`).set('Cookie', b.cookies).expect(404);
  });
});
