import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ORIGIN, type TestApp, startTestApp } from '../../test/test-app.js';
import { hashPassword } from '../auth/password-hasher.js';

/** Dashboard API, end to end. Skipped without DATABASE_ADMIN_URL. */
const adminUrl = process.env.DATABASE_ADMIN_URL;
const PASSWORD = 'correct horse battery staple';
const iso = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);

describe.skipIf(!adminUrl)('dashboard API', () => {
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
        tenantName: `Dash Org ${n}`,
        name: `Owner ${n}`,
        email: `dashowner${n}@example.com`,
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
    const email = `dash-${roleName.toLowerCase()}-${id.slice(0, 8)}@example.com`;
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

  it('returns real totals for the owner and never another organization’s data', async () => {
    const a = await org();
    const b = await org();
    const post = (cookies: string, path: string, body: object) =>
      send('post', path).set('Cookie', cookies).send(body).expect(201);

    await post(a.cookies, '/finance/invoices', {
      customer: 'Globex',
      amountCents: 150_000,
      status: 'PAID',
    });
    await post(a.cookies, '/finance/invoices', {
      customer: 'Initech',
      amountCents: 20_000,
      status: 'SENT',
      issuedOn: iso(-40),
      dueOn: iso(-10),
    });
    await post(a.cookies, '/finance/expenses', {
      description: 'Hosting',
      amountCents: 30_000,
      spentOn: iso(0),
    });
    await post(a.cookies, '/crm/contacts', { name: 'Ada', company: 'Globex', arr: 5000 });
    const project = await post(a.cookies, '/projects', { name: 'Launch', dueDate: iso(-1) });
    await post(a.cookies, `/projects/${project.body.id}/tasks`, {
      title: 'Ship it',
      priority: 'URGENT',
      dueDate: iso(-2),
    });
    await post(a.cookies, `/projects/${project.body.id}/tasks`, {
      title: 'Plan it',
      status: 'DONE',
    });

    const res = await send('get', '/dashboard').set('Cookie', a.cookies).expect(200);
    expect(res.body.finance.summary).toMatchObject({
      paidCents: 150_000,
      outstandingCents: 20_000,
      overdueCents: 20_000,
      expensesCents: 30_000,
    });
    expect(res.body.finance.months).toHaveLength(6);
    expect(res.body.finance.months[5]).toEqual({
      month: iso(0).slice(0, 7),
      revenueCents: 150_000,
      expensesCents: 30_000,
    });
    expect(res.body.finance.overdueCount).toBe(1);
    expect(res.body.finance.overdueInvoices[0]).toMatchObject({ customer: 'Initech' });
    expect(res.body.crm).toMatchObject({ contacts: 1, totalArr: 5000 });
    expect(res.body.projects).toMatchObject({
      activeCount: 1,
      openTasks: 1,
      doneTasks: 1,
      overdueTasks: 1,
      urgentTasks: 1,
    });
    expect(res.body.projects.upcoming[0]).toMatchObject({
      name: 'Launch',
      taskCount: 2,
      doneCount: 1,
      overdue: true,
    });
    expect(res.body.team.members).toBe(1);
    expect(res.body.activity).toHaveLength(5);

    const other = await send('get', '/dashboard').set('Cookie', b.cookies).expect(200);
    expect(other.body.finance.summary.paidCents).toBe(0);
    expect(other.body.finance.overdueInvoices).toEqual([]);
    expect(other.body.crm.contacts).toBe(0);
    expect(other.body.projects.upcoming).toEqual([]);
  });

  it('hides sections the role cannot read, and requires a login', async () => {
    const o = await org();
    const m = await member(o, 'Member');
    const res = await send('get', '/dashboard').set('Cookie', m.cookies).expect(200);
    expect(res.body.finance).toBeNull();
    expect(res.body.activity).toBeNull();
    expect(res.body.crm).not.toBeNull();
    expect(res.body.projects).not.toBeNull();
    expect(res.body.team.members).toBe(2);

    await send('get', '/dashboard').expect(401);
  });
});
