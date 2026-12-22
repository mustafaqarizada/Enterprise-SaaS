import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ORIGIN, type TestApp, startTestApp } from '../../test/test-app.js';
import { hashPassword } from '../auth/password-hasher.js';

/** Projects and tasks API, end to end. Skipped without DATABASE_ADMIN_URL. */
const adminUrl = process.env.DATABASE_ADMIN_URL;
const PASSWORD = 'correct horse battery staple';

describe.skipIf(!adminUrl)('projects API', () => {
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
        tenantName: `Projects Org ${n}`,
        name: `Owner ${n}`,
        email: `projowner${n}@example.com`,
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
    const email = `proj-${roleName.toLowerCase()}-${id.slice(0, 8)}@example.com`;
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

  it('creates, edits, lists with progress, and deletes a project, with audit entries', async () => {
    const o = await org();
    const created = await send('post', '/projects')
      .set('Cookie', o.cookies)
      .send({ name: 'Website relaunch', dueDate: '2027-03-31' })
      .expect(201);
    expect(created.body).toMatchObject({
      name: 'Website relaunch',
      status: 'ACTIVE',
      dueDate: '2027-03-31',
      taskCount: 0,
      doneCount: 0,
    });
    const id = created.body.id as string;

    const task = (body: object) =>
      send('post', `/projects/${id}/tasks`).set('Cookie', o.cookies).send(body);
    await task({ title: 'Design mockups' }).expect(201);
    const second = await task({ title: 'Build pages', priority: 'HIGH' }).expect(201);
    await send('patch', `/tasks/${second.body.id}`)
      .set('Cookie', o.cookies)
      .send({ status: 'DONE' })
      .expect(200);

    const list = (await send('get', '/projects').set('Cookie', o.cookies).expect(200)).body;
    expect(list[0]).toMatchObject({ id, taskCount: 2, doneCount: 1 });

    const patched = await send('patch', `/projects/${id}`)
      .set('Cookie', o.cookies)
      .send({ status: 'ON_HOLD', dueDate: null })
      .expect(200);
    expect(patched.body).toMatchObject({ status: 'ON_HOLD', dueDate: null, taskCount: 2 });

    const detail = (await send('get', `/projects/${id}`).set('Cookie', o.cookies).expect(200)).body;
    expect(detail.tasks.map((x: { title: string }) => x.title)).toEqual([
      'Design mockups',
      'Build pages',
    ]);

    await send('delete', `/projects/${id}`).set('Cookie', o.cookies).expect(204);
    await send('get', `/projects/${id}`).set('Cookie', o.cookies).expect(404);
    const orphans = await t.admin.query(
      `SELECT count(*)::int AS n FROM tasks WHERE project_id = $1`,
      [id],
    );
    expect(orphans.rows[0].n).toBe(0); // tasks went with the project

    const audit = (
      await send('get', '/audit-logs?action=project.').set('Cookie', o.cookies).expect(200)
    ).body.items.map((e: { action: string }) => e.action);
    expect(audit).toEqual(['project.deleted', 'project.updated', 'project.created']);
  });

  it('hides archived projects unless asked, and validates input', async () => {
    const o = await org();
    const post = (body: object) => send('post', '/projects').set('Cookie', o.cookies).send(body);
    await post({ name: 'x' }).expect(400);
    await post({ name: 'Bad date', dueDate: '2027-13-45' }).expect(400);
    await post({ name: 'Bad status', status: 'DONE' }).expect(400);
    const old = await post({ name: 'Old project' }).expect(201);
    await send('patch', `/projects/${old.body.id}`)
      .set('Cookie', o.cookies)
      .send({ status: 'ARCHIVED' })
      .expect(200);
    expect((await send('get', '/projects').set('Cookie', o.cookies)).body).toEqual([]);
    expect(
      (await send('get', '/projects?status=ARCHIVED').set('Cookie', o.cookies)).body,
    ).toHaveLength(1);
    await send('patch', `/projects/${old.body.id}`).set('Cookie', o.cookies).send({}).expect(400);
  });

  it('validates tasks and only accepts assignees from the same organization', async () => {
    const a = await org();
    const b = await org();
    const project = await send('post', '/projects')
      .set('Cookie', a.cookies)
      .send({ name: 'P' + 'roject' })
      .expect(201);
    const add = (body: object) =>
      send('post', `/projects/${project.body.id}/tasks`).set('Cookie', a.cookies).send(body);
    await add({ title: '' }).expect(400);
    await add({ title: 'T', priority: 'LOW' }).expect(400);
    await add({ title: 'T', status: 'ARCHIVED' }).expect(400);
    await add({ title: 'T', assigneeId: b.userId }).expect(400); // someone from another organization
    const ok = await add({ title: 'Assigned', assigneeId: a.userId, dueDate: '2027-01-15' }).expect(
      201,
    );
    expect(ok.body).toMatchObject({ assigneeId: a.userId, dueDate: '2027-01-15' });
    expect(ok.body.assigneeName).toMatch(/^Owner \d+$/);

    // Unassign, then remove.
    const cleared = await send('patch', `/tasks/${ok.body.id}`)
      .set('Cookie', a.cookies)
      .send({ assigneeId: null })
      .expect(200);
    expect(cleared.body.assigneeId).toBeNull();
    await send('delete', `/tasks/${ok.body.id}`).set('Cookie', a.cookies).expect(204);
    await send('delete', `/tasks/${ok.body.id}`).set('Cookie', a.cookies).expect(404);
  });

  it('enforces permissions: Auditor reads only, Member writes', async () => {
    const o = await org();
    const p = await send('post', '/projects')
      .set('Cookie', o.cookies)
      .send({ name: 'Shared work' })
      .expect(201);

    const auditor = await member(o, 'Auditor');
    await send('get', '/projects').set('Cookie', auditor.cookies).expect(200);
    await send('get', `/projects/${p.body.id}`).set('Cookie', auditor.cookies).expect(200);
    await send('post', '/projects')
      .set('Cookie', auditor.cookies)
      .send({ name: 'Nope' })
      .expect(403);
    await send('post', `/projects/${p.body.id}/tasks`)
      .set('Cookie', auditor.cookies)
      .send({ title: 'Nope' })
      .expect(403);
    await send('delete', `/projects/${p.body.id}`).set('Cookie', auditor.cookies).expect(403);

    const m = await member(o, 'Member');
    await send('get', '/projects').set('Cookie', m.cookies).expect(200); // write implies read
    await send('post', `/projects/${p.body.id}/tasks`)
      .set('Cookie', m.cookies)
      .send({ title: 'By member', assigneeId: m.id })
      .expect(201);
  });

  it("never shows or touches another organization's projects and tasks", async () => {
    const a = await org();
    const b = await org();
    const p = await send('post', '/projects')
      .set('Cookie', a.cookies)
      .send({ name: 'Only A' })
      .expect(201);
    const task = await send('post', `/projects/${p.body.id}/tasks`)
      .set('Cookie', a.cookies)
      .send({ title: 'A task' })
      .expect(201);

    expect((await send('get', '/projects').set('Cookie', b.cookies)).body).toEqual([]);
    await send('get', `/projects/${p.body.id}`).set('Cookie', b.cookies).expect(404);
    await send('patch', `/projects/${p.body.id}`)
      .set('Cookie', b.cookies)
      .send({ name: 'Hijack' })
      .expect(404);
    await send('delete', `/projects/${p.body.id}`).set('Cookie', b.cookies).expect(404);
    await send('post', `/projects/${p.body.id}/tasks`)
      .set('Cookie', b.cookies)
      .send({ title: 'Sneak' })
      .expect(404);
    await send('patch', `/tasks/${task.body.id}`)
      .set('Cookie', b.cookies)
      .send({ status: 'DONE' })
      .expect(404);
    await send('delete', `/tasks/${task.body.id}`).set('Cookie', b.cookies).expect(404);
  });
});
