import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ORIGIN, type TestApp, startTestApp } from '../../test/test-app.js';
import { hashPassword } from '../auth/password-hasher.js';

/** Finance API, end to end. Skipped without DATABASE_ADMIN_URL. */
const adminUrl = process.env.DATABASE_ADMIN_URL;
const PASSWORD = 'correct horse battery staple';
const iso = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);

describe.skipIf(!adminUrl)('finance API', () => {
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
        tenantName: `Finance Org ${n}`,
        name: `Owner ${n}`,
        email: `finowner${n}@example.com`,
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
    const email = `fin-${roleName.toLowerCase()}-${id.slice(0, 8)}@example.com`;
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

  it('numbers invoices in order, derives overdue, tracks the paid date, and limits deletion', async () => {
    const o = await org();
    const create = (body: object) =>
      send('post', '/finance/invoices').set('Cookie', o.cookies).send(body);

    const first = await create({ customer: 'Globex', amountCents: 150_000 }).expect(201);
    expect(first.body).toMatchObject({
      number: 'INV-0001',
      status: 'DRAFT',
      issuedOn: iso(0),
      dueOn: iso(30),
      paidOn: null,
      overdue: false,
    });
    const second = await create({
      customer: 'Initech',
      amountCents: 20_000,
      status: 'SENT',
      issuedOn: iso(-40),
      dueOn: iso(-10),
    }).expect(201);
    expect(second.body).toMatchObject({ number: 'INV-0002', overdue: true });

    // Paying sets the paid date and clears "overdue"; un-paying clears the date again.
    const paid = await send('patch', `/finance/invoices/${second.body.id}`)
      .set('Cookie', o.cookies)
      .send({ status: 'PAID' })
      .expect(200);
    expect(paid.body).toMatchObject({ status: 'PAID', paidOn: iso(0), overdue: false });
    const reopened = await send('patch', `/finance/invoices/${second.body.id}`)
      .set('Cookie', o.cookies)
      .send({ status: 'SENT' })
      .expect(200);
    expect(reopened.body).toMatchObject({ paidOn: null, overdue: true });

    // Only drafts and void invoices can be deleted.
    await send('delete', `/finance/invoices/${second.body.id}`)
      .set('Cookie', o.cookies)
      .expect(409);
    await send('delete', `/finance/invoices/${first.body.id}`).set('Cookie', o.cookies).expect(204);
    await send('delete', `/finance/invoices/${first.body.id}`).set('Cookie', o.cookies).expect(404);

    // Numbers never go backwards, even after a deletion at the end.
    const third = await create({ customer: 'Umbrella', amountCents: 1 }).expect(201);
    expect(third.body.number).toBe('INV-0003');

    const audit = (
      await send('get', '/audit-logs?action=finance.invoice.').set('Cookie', o.cookies).expect(200)
    ).body.items.map((e: { action: string }) => e.action);
    expect(audit).toContain('finance.invoice.created');
    expect(audit).toContain('finance.invoice.updated');
    expect(audit).toContain('finance.invoice.deleted');
  });

  it('validates amounts, dates and statuses', async () => {
    const o = await org();
    const post = (body: object) =>
      send('post', '/finance/invoices').set('Cookie', o.cookies).send(body);
    await post({ customer: 'x', amountCents: 100 }).expect(400);
    await post({ customer: 'Valid Co', amountCents: -1 }).expect(400);
    await post({ customer: 'Valid Co', amountCents: 10.5 }).expect(400);
    await post({ customer: 'Valid Co', amountCents: 2_000_000_000 }).expect(400);
    await post({ customer: 'Valid Co', amountCents: 100, status: 'OVERDUE' }).expect(400);
    await post({ customer: 'Valid Co', amountCents: 100, issuedOn: '2027-13-40' }).expect(400);
    await post({
      customer: 'Valid Co',
      amountCents: 100,
      issuedOn: '2027-02-10',
      dueOn: '2027-02-01',
    }).expect(400);
    const ok = await post({ customer: 'Valid Co', amountCents: 100 }).expect(201);
    await send('patch', `/finance/invoices/${ok.body.id}`)
      .set('Cookie', o.cookies)
      .send({})
      .expect(400);
    // Moving only the due date to before the (saved) issue date is rejected too.
    await send('patch', `/finance/invoices/${ok.body.id}`)
      .set('Cookie', o.cookies)
      .send({ dueOn: iso(-5) })
      .expect(400);
  });

  it('lists with search, status filter and paging, and adds up the summary', async () => {
    const o = await org();
    const inv = (body: object) =>
      send('post', '/finance/invoices').set('Cookie', o.cookies).send(body).expect(201);
    await inv({ customer: 'Alpha Corp', amountCents: 100_000, status: 'PAID' });
    await inv({ customer: 'Beta Corp', amountCents: 50_000, status: 'SENT' });
    await inv({
      customer: 'Gamma Ltd',
      amountCents: 25_000,
      status: 'SENT',
      issuedOn: iso(-60),
      dueOn: iso(-30),
    });
    await inv({ customer: 'Delta Ltd', amountCents: 9_999, status: 'DRAFT' });
    await send('post', '/finance/expenses')
      .set('Cookie', o.cookies)
      .send({
        description: 'Cloud hosting',
        amountCents: 30_000,
        spentOn: iso(-3),
        category: 'SOFTWARE',
      })
      .expect(201);

    expect(
      (await send('get', '/finance/invoices?search=corp').set('Cookie', o.cookies)).body.total,
    ).toBe(2);
    expect(
      (await send('get', '/finance/invoices?status=SENT').set('Cookie', o.cookies)).body.total,
    ).toBe(2);
    const page = await send('get', '/finance/invoices?limit=3&offset=3').set('Cookie', o.cookies);
    expect(page.body).toMatchObject({ total: 4, limit: 3, offset: 3 });
    expect(page.body.items).toHaveLength(1);

    const summary = (await send('get', '/finance/summary').set('Cookie', o.cookies).expect(200))
      .body;
    expect(summary).toEqual({
      paidCents: 100_000,
      outstandingCents: 75_000,
      overdueCents: 25_000,
      expensesCents: 30_000,
      netCents: 70_000,
    });
  });

  it('manages expenses with audit entries', async () => {
    const o = await org();
    const created = await send('post', '/finance/expenses')
      .set('Cookie', o.cookies)
      .send({
        description: 'Team offsite',
        vendor: 'Hotel Co',
        category: 'TRAVEL',
        amountCents: 450_000,
        spentOn: iso(-1),
      })
      .expect(201);
    expect(created.body).toMatchObject({
      category: 'TRAVEL',
      amountCents: 450_000,
      spentOn: iso(-1),
    });
    await send('post', '/finance/expenses')
      .set('Cookie', o.cookies)
      .send({ description: 'Bad', amountCents: 1, spentOn: iso(0), category: 'GAMBLING' })
      .expect(400);

    const patched = await send('patch', `/finance/expenses/${created.body.id}`)
      .set('Cookie', o.cookies)
      .send({ amountCents: 400_000 })
      .expect(200);
    expect(patched.body).toMatchObject({ amountCents: 400_000, vendor: 'Hotel Co' });
    const list = (await send('get', '/finance/expenses').set('Cookie', o.cookies).expect(200)).body;
    expect(list.total).toBe(1);
    await send('delete', `/finance/expenses/${created.body.id}`)
      .set('Cookie', o.cookies)
      .expect(204);
    await send('delete', `/finance/expenses/${created.body.id}`)
      .set('Cookie', o.cookies)
      .expect(404);

    const audit = (
      await send('get', '/audit-logs?action=finance.expense.').set('Cookie', o.cookies).expect(200)
    ).body.items.map((e: { action: string }) => e.action);
    expect(audit).toEqual([
      'finance.expense.deleted',
      'finance.expense.updated',
      'finance.expense.created',
    ]);
  });

  it('enforces permissions: Auditor reads only, Member has no access, write implies read', async () => {
    const o = await org();
    const inv = await send('post', '/finance/invoices')
      .set('Cookie', o.cookies)
      .send({ customer: 'Visible Co', amountCents: 500 })
      .expect(201);

    const auditor = await member(o, 'Auditor');
    await send('get', '/finance/summary').set('Cookie', auditor.cookies).expect(200);
    await send('get', '/finance/invoices').set('Cookie', auditor.cookies).expect(200);
    await send('post', '/finance/invoices')
      .set('Cookie', auditor.cookies)
      .send({ customer: 'Nope Co', amountCents: 1 })
      .expect(403);
    await send('delete', `/finance/invoices/${inv.body.id}`)
      .set('Cookie', auditor.cookies)
      .expect(403);

    const plain = await member(o, 'Member');
    await send('get', '/finance/summary').set('Cookie', plain.cookies).expect(403);
    await send('get', '/finance/invoices').set('Cookie', plain.cookies).expect(403);

    const admin = await member(o, 'Admin');
    await send('post', '/finance/invoices')
      .set('Cookie', admin.cookies)
      .send({ customer: 'By Admin', amountCents: 1 })
      .expect(201);
  });

  it("never shows or touches another organization's money", async () => {
    const a = await org();
    const b = await org();
    const inv = await send('post', '/finance/invoices')
      .set('Cookie', a.cookies)
      .send({ customer: 'Only A', amountCents: 777, status: 'PAID' })
      .expect(201);
    const exp = await send('post', '/finance/expenses')
      .set('Cookie', a.cookies)
      .send({ description: 'A expense', amountCents: 1, spentOn: iso(0) })
      .expect(201);

    expect((await send('get', '/finance/invoices').set('Cookie', b.cookies)).body.total).toBe(0);
    expect((await send('get', '/finance/summary').set('Cookie', b.cookies)).body.paidCents).toBe(0);
    await send('patch', `/finance/invoices/${inv.body.id}`)
      .set('Cookie', b.cookies)
      .send({ status: 'VOID' })
      .expect(404);
    await send('delete', `/finance/invoices/${inv.body.id}`).set('Cookie', b.cookies).expect(404);
    await send('patch', `/finance/expenses/${exp.body.id}`)
      .set('Cookie', b.cookies)
      .send({ amountCents: 9 })
      .expect(404);
    await send('delete', `/finance/expenses/${exp.body.id}`).set('Cookie', b.cookies).expect(404);
    // The same invoice number can exist in both organizations.
    const other = await send('post', '/finance/invoices')
      .set('Cookie', b.cookies)
      .send({ customer: 'Only B', amountCents: 1 })
      .expect(201);
    expect(other.body.number).toBe('INV-0001');
  });
});
