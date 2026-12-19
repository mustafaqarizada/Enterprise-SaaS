import * as OTPAuth from 'otpauth';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MailService } from '../mail/mail.service.js';
import { ORIGIN, type TestApp, startTestApp } from '../../test/test-app.js';

/** Two-factor, password reset and invitations, end to end. Skipped without DATABASE_ADMIN_URL. */
const adminUrl = process.env.DATABASE_ADMIN_URL;
const PASSWORD = 'correct horse battery staple';

describe.skipIf(!adminUrl)('auth extras: two-factor, password reset, invitations', () => {
  let t: TestApp;
  let mail: MailService;

  const post = (path: string) => request(t.server).post(`/api${path}`).set('Origin', ORIGIN);
  const get = (path: string) => request(t.server).get(`/api${path}`).set('Origin', ORIGIN);
  const del = (path: string) => request(t.server).delete(`/api${path}`).set('Origin', ORIGIN);

  let n = 0;
  const register = () => {
    n += 1;
    return post('/auth/register').send({
      tenantName: `Org ${n}`,
      name: `User ${n}`,
      email: `user${n}@example.com`,
      password: PASSWORD,
    });
  };
  const cookiesOf = (res: request.Response) =>
    ((res.headers['set-cookie'] as unknown as string[] | undefined) ?? [])
      .map((c) => c.split(';')[0])
      .join('; ');
  const linkToken = (text: string) => /token=([^\s]+)/.exec(text)![1];
  const lastMail = () => mail.outbox[mail.outbox.length - 1];

  beforeAll(async () => {
    t = await startTestApp(adminUrl!);
    mail = t.app.get(MailService);
  });
  afterAll(async () => {
    await t?.stop();
  });

  it('two-factor: setup, enable, challenge at login, replay protection, recovery codes, disable', async () => {
    const reg = await register().expect(201);
    const cookies = cookiesOf(reg);
    const email = reg.body.user.email as string;

    const setup = await post('/auth/mfa/setup').set('Cookie', cookies).expect(200);
    expect(setup.body.qrDataUrl).toMatch(/^data:image\/png;base64,/);
    const totp = new OTPAuth.TOTP({
      secret: OTPAuth.Secret.fromBase32(setup.body.secret),
      digits: 6,
      period: 30,
    });

    // The secret is stored encrypted, never in plain text.
    const stored = await t.admin.query(`SELECT mfa_secret_enc FROM users WHERE email = $1`, [
      email,
    ]);
    expect(stored.rows[0].mfa_secret_enc).not.toContain(setup.body.secret);

    await post('/auth/mfa/enable').set('Cookie', cookies).send({ code: '000000' }).expect(401);
    const enabled = await post('/auth/mfa/enable')
      .set('Cookie', cookies)
      .send({ code: totp.generate() })
      .expect(200);
    expect(enabled.body.recoveryCodes).toHaveLength(10);

    // Login now stops after the password and hands out a challenge instead of cookies.
    const login = await post('/auth/login').send({ email, password: PASSWORD }).expect(200);
    expect(login.body.mfaRequired).toBe(true);
    expect(login.headers['set-cookie']).toBeUndefined();
    const mfaToken = login.body.mfaToken as string;
    await get('/auth/me').set('Cookie', `nexus_at=${mfaToken}`).expect(401); // not usable as an access token

    await post('/auth/mfa/login').send({ mfaToken, code: '123456' }).expect(401);
    // The step used by enable() is spent; the next 30-second step is accepted once.
    const next = totp.generate({ timestamp: Date.now() + 30_000 });
    const done = await post('/auth/mfa/login').send({ mfaToken, code: next }).expect(200);
    expect(done.body.user.mfaEnabled).toBe(true);
    await get('/auth/me').set('Cookie', cookiesOf(done)).expect(200);
    await post('/auth/mfa/login').send({ mfaToken, code: next }).expect(401); // replay

    // Recovery codes work exactly once.
    const [code1, code2] = enabled.body.recoveryCodes as string[];
    await post('/auth/mfa/login').send({ mfaToken, code: code1 }).expect(200);
    await post('/auth/mfa/login').send({ mfaToken, code: code1 }).expect(401);

    // Disabling needs the password and a valid code.
    const session = cookiesOf(done);
    await post('/auth/mfa/disable')
      .set('Cookie', session)
      .send({ password: 'wrong-wrong-wrong', code: code2 })
      .expect(401);
    await post('/auth/mfa/disable')
      .set('Cookie', session)
      .send({ password: PASSWORD, code: code2 })
      .expect(204);
    const plain = await post('/auth/login').send({ email, password: PASSWORD }).expect(200);
    expect(plain.body.mfaRequired).toBeUndefined();
    expect(plain.body.user.mfaEnabled).toBe(false);
  });

  it('guessing second-factor codes counts toward the lockout', async () => {
    const reg = await register().expect(201);
    const email = reg.body.user.email as string;
    const cookies = cookiesOf(reg);
    const setup = await post('/auth/mfa/setup').set('Cookie', cookies).expect(200);
    const totp = new OTPAuth.TOTP({
      secret: OTPAuth.Secret.fromBase32(setup.body.secret),
      digits: 6,
      period: 30,
    });
    await post('/auth/mfa/enable')
      .set('Cookie', cookies)
      .send({ code: totp.generate() })
      .expect(200);

    const { mfaToken } = (await post('/auth/login').send({ email, password: PASSWORD }).expect(200))
      .body;
    for (let i = 0; i < 5; i += 1) {
      await post('/auth/mfa/login').send({ mfaToken, code: '111111' }).expect(401);
    }
    await post('/auth/mfa/login')
      .send({ mfaToken, code: totp.generate({ timestamp: Date.now() + 30_000 }) })
      .expect(429);
  });

  it('password reset: same answer for unknown emails, single-use link, signs out everywhere', async () => {
    const reg = await register().expect(201);
    const email = reg.body.user.email as string;
    const oldSession = cookiesOf(reg);
    const before = mail.outbox.length;

    await post('/auth/forgot-password').send({ email: 'nobody@example.com' }).expect(204);
    expect(mail.outbox.length).toBe(before); // no email, but the caller cannot tell
    await post('/auth/forgot-password').send({ email }).expect(204);
    expect(mail.outbox.length).toBe(before + 1);
    expect(lastMail().to).toBe(email);
    const token = linkToken(lastMail().text);

    await post('/auth/reset-password').send({ token, password: 'short' }).expect(400);
    await post('/auth/reset-password')
      .send({ token: 'x'.repeat(40), password: 'a brand new password 1' })
      .expect(400);
    await post('/auth/reset-password')
      .send({ token, password: 'a brand new password 1' })
      .expect(204);
    await post('/auth/reset-password')
      .send({ token, password: 'another new password 2' })
      .expect(400); // single use

    await get('/auth/me').set('Cookie', oldSession).expect(401); // old sessions are dead
    await post('/auth/login').send({ email, password: PASSWORD }).expect(401);
    await post('/auth/login').send({ email, password: 'a brand new password 1' }).expect(200);
  });

  it('invitations: create, list, accept, role limits, revoke', async () => {
    const owner = await register().expect(201);
    const ownerCookies = cookiesOf(owner);
    const roles = (await get('/roles').set('Cookie', ownerCookies).expect(200)).body as {
      id: string;
      name: string;
    }[];
    const roleId = (name: string) => roles.find((r) => r.name === name)!.id;

    const created = await post('/invitations')
      .set('Cookie', ownerCookies)
      .send({ email: 'Newbie@Example.com', roleId: roleId('Member') })
      .expect(201);
    expect(created.body.email).toBe('newbie@example.com');
    expect(JSON.stringify(created.body)).not.toMatch(/token/i);
    expect((await get('/invitations').set('Cookie', ownerCookies).expect(200)).body).toHaveLength(
      1,
    );
    const token = linkToken(lastMail().text);

    await post('/invitations/accept')
      .send({ token: 'not-a-real-token-not-a-real-token' })
      .expect(400);
    await post('/invitations/accept')
      .send({ token, password: 'x'.repeat(14) })
      .expect(400); // new users need a name
    await post('/invitations/accept')
      .send({ token, name: 'Newbie', password: 'short' })
      .expect(400);
    await post('/invitations/accept')
      .send({ token, name: 'Newbie', password: PASSWORD })
      .expect(200);
    await post('/invitations/accept')
      .send({ token, name: 'Newbie', password: PASSWORD })
      .expect(400); // single use
    expect((await get('/invitations').set('Cookie', ownerCookies).expect(200)).body).toHaveLength(
      0,
    );

    const member = await post('/auth/login')
      .send({ email: 'newbie@example.com', password: PASSWORD })
      .expect(200);
    expect(member.body.activeTenantId).toBe(owner.body.activeTenantId);
    const memberCookies = cookiesOf(member);
    await post('/invitations')
      .set('Cookie', memberCookies)
      .send({ email: 'z@example.com', roleId: roleId('Member') })
      .expect(403);

    // An Admin cannot invite someone as Owner (more access than the Admin holds).
    await post('/invitations')
      .set('Cookie', ownerCookies)
      .send({ email: 'admin@example.com', roleId: roleId('Admin') })
      .expect(201);
    await post('/invitations/accept')
      .send({ token: linkToken(lastMail().text), name: 'Admin', password: PASSWORD })
      .expect(200);
    const admin = await post('/auth/login')
      .send({ email: 'admin@example.com', password: PASSWORD })
      .expect(200);
    await post('/invitations')
      .set('Cookie', cookiesOf(admin))
      .send({ email: 'boss@example.com', roleId: roleId('Owner') })
      .expect(403);

    // Revoked invitations cannot be accepted.
    const pending = await post('/invitations')
      .set('Cookie', ownerCookies)
      .send({ email: 'late@example.com', roleId: roleId('Auditor') })
      .expect(201);
    const lateToken = linkToken(lastMail().text);
    await del(`/invitations/${pending.body.id}`).set('Cookie', ownerCookies).expect(204);
    await post('/invitations/accept')
      .send({ token: lateToken, name: 'Late', password: PASSWORD })
      .expect(400);
  });

  it('invitations: existing users prove who they are with their password, and tenants stay separate', async () => {
    const a = await register().expect(201);
    const b = await register().expect(201);
    const rolesB = (await get('/roles').set('Cookie', cookiesOf(b)).expect(200)).body as {
      id: string;
      name: string;
    }[];

    // A role id from another tenant cannot be used.
    const rolesA = (await get('/roles').set('Cookie', cookiesOf(a)).expect(200)).body as {
      id: string;
      name: string;
    }[];
    await post('/invitations')
      .set('Cookie', cookiesOf(b))
      .send({ email: 'x@example.com', roleId: rolesA[0].id })
      .expect(404);

    await post('/invitations')
      .set('Cookie', cookiesOf(b))
      .send({ email: a.body.user.email, roleId: rolesB.find((r) => r.name === 'Member')!.id })
      .expect(201);
    const token = linkToken(lastMail().text);
    await post('/invitations/accept').send({ token, password: 'wrong-wrong-wrong' }).expect(401);
    await post('/invitations/accept').send({ token, password: PASSWORD }).expect(200);

    const login = await post('/auth/login')
      .send({ email: a.body.user.email, password: PASSWORD })
      .expect(200);
    expect(login.body.tenants).toHaveLength(2);
    expect(login.body.activeTenantId).toBeNull();
  });
});
