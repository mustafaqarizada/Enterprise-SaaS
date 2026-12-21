import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ORIGIN, type TestApp, startTestApp } from '../../test/test-app.js';
import { hashPassword } from '../auth/password-hasher.js';

/** CRM API, end to end. Skipped without DATABASE_ADMIN_URL. */
const adminUrl = process.env.DATABASE_ADMIN_URL;
const PASSWORD = 'correct horse battery staple';

describe.skipIf(!adminUrl)('CRM API', () => {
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
        tenantName: `CRM Org ${n}`,
        name: `Owner ${n}`,
        email: `crmowner${n}@example.com`,
        password: PASSWORD,
      })
      .expect(201);
    return {
      cookies: cookiesOf(reg),
      userId: reg.body.user.id as string,
      tenantId: reg.body.activeTenantId as string,
    };
  }
  async function member(o: Awaited<ReturnType<typeof org>>, roleName: string) {
    const roleId = (
      await t.admin.query(`SELECT id FROM roles WHERE tenant_id = $1 AND name = $2`, [
        o.tenantId,
        roleName,
      ])
    ).rows[0].id as string;
    const id = randomUUID();
    const email = `crm-${roleName.toLowerCase()}-${id.slice(0, 8)}@example.com`;
    await t.admin.query(
      `INSERT INTO users (id, email, name, password_hash, status, updated_at) VALUES ($1, $2, $3, $4, 'ACTIVE', now())`,
      [id, email, roleName, await hashPassword(PASSWORD)],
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

  it('creates, reads, edits and deletes a contact, owned by its creator, with audit entries', async () => {
    const o = await org();
    const created = await send('post', '/crm/contacts')
      .set('Cookie', o.cookies)
      .send({ name: 'Ada Lovelace', company: 'Analytical Co', email: 'ADA@Example.com', arr: 1200 })
      .expect(201);
    expect(created.body).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      segment: 'LEAD',
      stage: 'Discovery',
      arr: 1200,
      ownerId: o.userId,
    });
    const id = created.body.id as string;

    // Partial update: untouched fields keep their saved values.
    const patched = await send('patch', `/crm/contacts/${id}`)
      .set('Cookie', o.cookies)
      .send({ stage: 'Negotiation', segment: 'ENTERPRISE' })
      .expect(200);
    expect(patched.body).toMatchObject({ stage: 'Negotiation', segment: 'ENTERPRISE', arr: 1200 });

    const detail = await send('get', `/crm/contacts/${id}`).set('Cookie', o.cookies).expect(200);
    expect(detail.body.notes).toEqual([]);

    await send('delete', `/crm/contacts/${id}`).set('Cookie', o.cookies).expect(204);
    await send('get', `/crm/contacts/${id}`).set('Cookie', o.cookies).expect(404);

    const audit = (
      await send('get', '/audit-logs?action=crm.').set('Cookie', o.cookies).expect(200)
    ).body.items.map((e: { action: string }) => e.action);
    expect(audit).toEqual(['crm.contact.deleted', 'crm.contact.updated', 'crm.contact.created']);
  });

  it('validates input', async () => {
    const o = await org();
    const post = (body: object) =>
      send('post', '/crm/contacts').set('Cookie', o.cookies).send(body);
    await post({ company: 'No name' }).expect(400);
    await post({ name: 'Bad Mail', company: 'X', email: 'nope' }).expect(400);
    await post({ name: 'Bad Seg', company: 'X', segment: 'VIP' }).expect(400);
    await post({ name: 'Neg Arr', company: 'X', arr: -5 }).expect(400);
    await post({ name: 'Stranger', company: 'X', ownerId: randomUUID() }).expect(400);
    const ok = await post({ name: 'Fine', company: 'X' }).expect(201);
    await send('patch', `/crm/contacts/${ok.body.id}`)
      .set('Cookie', o.cookies)
      .send({})
      .expect(400);
  });

  it('searches, filters by segment, pages, and summarises', async () => {
    const o = await org();
    const add = (name: string, company: string, segment: string, arr: number) =>
      send('post', '/crm/contacts')
        .set('Cookie', o.cookies)
        .send({ name, company, segment, arr })
        .expect(201);
    await add('Alice Ng', 'Globex', 'ENTERPRISE', 5000);
    await add('Bob Ray', 'Initech', 'LEAD', 100);
    await add('Cara Dee', 'Globex', 'AT_RISK', 900);

    const byCompany = await send('get', '/crm/contacts?search=globex').set('Cookie', o.cookies);
    expect(byCompany.body.total).toBe(2);
    const seg = await send('get', '/crm/contacts?segment=LEAD').set('Cookie', o.cookies);
    expect(seg.body.items.map((c: { name: string }) => c.name)).toEqual(['Bob Ray']);
    const page = await send('get', '/crm/contacts?limit=2&offset=2').set('Cookie', o.cookies);
    expect(page.body).toMatchObject({ total: 3, limit: 2, offset: 2 });
    expect(page.body.items).toHaveLength(1);

    const summary = (await send('get', '/crm/summary').set('Cookie', o.cookies).expect(200)).body;
    expect(summary).toMatchObject({
      contacts: 3,
      totalArr: 6000,
      bySegment: { ENTERPRISE: 1, LEAD: 1, PARTNER: 0, AT_RISK: 1 },
    });
  });

  it('keeps an append-only note journal per contact', async () => {
    const o = await org();
    const c = await send('post', '/crm/contacts')
      .set('Cookie', o.cookies)
      .send({ name: 'Note Taker', company: 'Notes Inc' })
      .expect(201);
    await send('post', `/crm/contacts/${c.body.id}/notes`)
      .set('Cookie', o.cookies)
      .send({ body: '   ' })
      .expect(400);
    const note = await send('post', `/crm/contacts/${c.body.id}/notes`)
      .set('Cookie', o.cookies)
      .send({ body: 'Asked for a security review.' })
      .expect(201);
    expect(note.body).toMatchObject({
      body: 'Asked for a security review.',
      authorName: expect.stringMatching(/^Owner \d+$/),
    });
    const detail = (await send('get', `/crm/contacts/${c.body.id}`).set('Cookie', o.cookies)).body;
    expect(detail.notes).toHaveLength(1);
  });

  it('enforces permissions: Auditor reads, Member writes, custom roles with write may also read', async () => {
    const o = await org();
    const c = await send('post', '/crm/contacts')
      .set('Cookie', o.cookies)
      .send({ name: 'Shared', company: 'Everyone' })
      .expect(201);

    const auditor = await member(o, 'Auditor');
    await send('get', '/crm/contacts').set('Cookie', auditor.cookies).expect(200);
    await send('post', '/crm/contacts')
      .set('Cookie', auditor.cookies)
      .send({ name: 'Nope', company: 'X' })
      .expect(403);
    await send('delete', `/crm/contacts/${c.body.id}`).set('Cookie', auditor.cookies).expect(403);

    const m = await member(o, 'Member');
    await send('get', '/crm/summary').set('Cookie', m.cookies).expect(200); // write implies read
    await send('post', '/crm/contacts')
      .set('Cookie', m.cookies)
      .send({ name: 'By Member', company: 'X', ownerId: m.id })
      .expect(201);
  });

  it("never shows or touches another organization's contacts", async () => {
    const a = await org();
    const b = await org();
    const c = await send('post', '/crm/contacts')
      .set('Cookie', a.cookies)
      .send({ name: 'Only A', company: 'A Corp' })
      .expect(201);
    expect((await send('get', '/crm/contacts').set('Cookie', b.cookies)).body.total).toBe(0);
    await send('get', `/crm/contacts/${c.body.id}`).set('Cookie', b.cookies).expect(404);
    await send('patch', `/crm/contacts/${c.body.id}`)
      .set('Cookie', b.cookies)
      .send({ name: 'Hijacked' })
      .expect(404);
    await send('delete', `/crm/contacts/${c.body.id}`).set('Cookie', b.cookies).expect(404);
    await send('post', `/crm/contacts/${c.body.id}/notes`)
      .set('Cookie', b.cookies)
      .send({ body: 'sneaky' })
      .expect(404);
    // An owner from another organization is rejected too.
    await send('post', '/crm/contacts')
      .set('Cookie', b.cookies)
      .send({ name: 'X', company: 'Y', ownerId: a.userId })
      .expect(400);
  });
});
