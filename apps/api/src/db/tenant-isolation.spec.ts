import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { provisionAppRole } from '../../scripts/provision-roles.js';

/**
 * Integration tests against a real PostgreSQL. They create a throwaway database, apply the real
 * migration files from scratch, then try to break tenant isolation as the restricted app role.
 * Skipped unless DATABASE_ADMIN_URL is set (CI sets it; locally run `npm run db:up` first).
 */
const adminUrl = process.env.DATABASE_ADMIN_URL;
// Same password as development: the role is cluster-wide (see test/test-app.ts).
const APP_PASSWORD = process.env.APP_DB_PASSWORD || 'test_app_password';

function withDatabase(url: string, database: string, user?: string, password?: string) {
  const u = new URL(url);
  u.pathname = `/${database}`;
  if (user) u.username = user;
  if (password) u.password = password;
  return u.toString();
}

describe.skipIf(!adminUrl)('tenant isolation (row-level security)', () => {
  const dbName = `nexus_test_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
  let admin: pg.Client; // owner/superuser connection to the throwaway database
  let app: pg.Pool; // restricted nexus_app connection (what the API uses)

  const tenantA = randomUUID();
  const tenantB = randomUUID();
  const userA = randomUUID();
  const userB = randomUUID();
  const multiUser = randomUUID(); // belongs to both tenants
  const roleA = randomUUID();
  const roleB = randomUUID();

  /** Runs fn in a transaction with the tenant/user context set, like PrismaService.withTenant. */
  async function asContext<T>(
    ctx: { tenantId?: string; userId?: string },
    fn: (c: pg.PoolClient) => Promise<T>,
  ): Promise<T> {
    const c = await app.connect();
    try {
      await c.query('BEGIN');
      await c.query(
        `SELECT set_config('app.tenant_id', $1, true), set_config('app.user_id', $2, true)`,
        [ctx.tenantId ?? '', ctx.userId ?? ''],
      );
      const result = await fn(c);
      await c.query('COMMIT');
      return result;
    } catch (err) {
      await c.query('ROLLBACK');
      throw err;
    } finally {
      c.release();
    }
  }

  const now = () => new Date().toISOString();

  async function seedTenant(id: string, slug: string, roleId: string, userId: string) {
    await asContext({ tenantId: id }, async (c) => {
      await c.query(`INSERT INTO tenants (id, name, slug, updated_at) VALUES ($1, $2, $2, $3)`, [
        id,
        slug,
        now(),
      ]);
      await c.query(
        `INSERT INTO roles (id, tenant_id, name, permissions, updated_at) VALUES ($1, $2, 'Admin', ARRAY['users:read'], $3)`,
        [roleId, id, now()],
      );
    });
    await app.query(`INSERT INTO users (id, email, name, updated_at) VALUES ($1, $2, $2, $3)`, [
      userId,
      `${slug}@example.com`,
      now(),
    ]);
    await asContext({ tenantId: id }, (c) =>
      c.query(
        `INSERT INTO memberships (tenant_id, user_id, role_id, updated_at) VALUES ($1, $2, $3, $4)`,
        [id, userId, roleId, now()],
      ),
    );
  }

  beforeAll(async () => {
    const maintenance = new pg.Client({ connectionString: withDatabase(adminUrl!, 'postgres') });
    await maintenance.connect();
    await provisionAppRole(maintenance, APP_PASSWORD);
    await maintenance.query(`CREATE DATABASE ${dbName}`);
    await maintenance.end();

    admin = new pg.Client({ connectionString: withDatabase(adminUrl!, dbName) });
    await admin.connect();
    const migrationsDir = join(import.meta.dirname, '../../prisma/migrations');
    const folders = readdirSync(migrationsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
    for (const folder of folders) {
      await admin.query(readFileSync(join(migrationsDir, folder, 'migration.sql'), 'utf8'));
    }

    app = new pg.Pool({
      connectionString: withDatabase(adminUrl!, dbName, 'nexus_app', APP_PASSWORD),
      max: 1, // one connection makes any context leak between requests obvious
    });

    await seedTenant(tenantA, 'tenant-a', roleA, userA);
    await seedTenant(tenantB, 'tenant-b', roleB, userB);
    // A user who belongs to both tenants.
    await app.query(
      `INSERT INTO users (id, email, name, updated_at) VALUES ($1, 'multi@example.com', 'Multi', $2)`,
      [multiUser, now()],
    );
    for (const [t, r] of [
      [tenantA, roleA],
      [tenantB, roleB],
    ]) {
      await asContext({ tenantId: t }, (c) =>
        c.query(
          `INSERT INTO memberships (tenant_id, user_id, role_id, updated_at) VALUES ($1, $2, $3, $4)`,
          [t, multiUser, r, now()],
        ),
      );
    }
  });

  afterAll(async () => {
    await app?.end();
    await admin?.end();
    const maintenance = new pg.Client({ connectionString: withDatabase(adminUrl!, 'postgres') });
    await maintenance.connect();
    await maintenance.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
    await maintenance.end();
  });

  it('re-provisioning strips dangerous attributes from an existing role', async () => {
    await admin.query(`ALTER ROLE nexus_app BYPASSRLS`);
    await provisionAppRole(admin, APP_PASSWORD);
    const { rows } = await admin.query(
      `SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = 'nexus_app'`,
    );
    expect(rows[0]).toEqual({ rolsuper: false, rolbypassrls: false });
  });

  it('connects as a role that cannot bypass row-level security', async () => {
    const { rows } = await app.query(
      `SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user`,
    );
    expect(rows[0]).toEqual({ rolsuper: false, rolbypassrls: false });
  });

  it('shows a tenant only its own rows', async () => {
    const roles = await asContext({ tenantId: tenantA }, (c) =>
      c.query(`SELECT tenant_id FROM roles`),
    );
    expect(roles.rows).toHaveLength(1);
    expect(roles.rows[0].tenant_id).toBe(tenantA);

    const members = await asContext({ tenantId: tenantA }, (c) =>
      c.query(`SELECT user_id FROM memberships`),
    );
    expect(members.rows.map((r) => r.user_id).sort()).toEqual([userA, multiUser].sort());

    const tenants = await asContext({ tenantId: tenantA }, (c) =>
      c.query(`SELECT id FROM tenants`),
    );
    expect(tenants.rows).toEqual([{ id: tenantA }]);
  });

  it('fails closed: no tenant context means no rows', async () => {
    for (const table of [
      'tenants',
      'roles',
      'memberships',
      'audit_logs',
      'crm_contacts',
      'crm_notes',
      'projects',
      'tasks',
      'invoices',
      'expenses',
      'documents',
    ]) {
      const { rows } = await app.query(`SELECT count(*)::int AS n FROM ${table}`);
      expect(rows[0].n, table).toBe(0);
    }
  });

  it('does not leak context to the next request on the same pooled connection', async () => {
    await asContext({ tenantId: tenantA }, (c) => c.query(`SELECT 1`));
    const { rows } = await app.query(`SELECT count(*)::int AS n FROM roles`);
    expect(rows[0].n).toBe(0);
  });

  it('rejects writing a row into another tenant', async () => {
    await expect(
      asContext({ tenantId: tenantA }, (c) =>
        c.query(`INSERT INTO roles (tenant_id, name, updated_at) VALUES ($1, 'Evil', $2)`, [
          tenantB,
          now(),
        ]),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("cannot update or delete another tenant's rows (they are invisible)", async () => {
    const upd = await asContext({ tenantId: tenantA }, (c) =>
      c.query(`UPDATE roles SET description = 'pwned' WHERE tenant_id = $1`, [tenantB]),
    );
    expect(upd.rowCount).toBe(0);
    const del = await asContext({ tenantId: tenantA }, (c) =>
      c.query(`DELETE FROM memberships WHERE tenant_id = $1`, [tenantB]),
    );
    expect(del.rowCount).toBe(0);
    const { rows } = await admin.query(`SELECT description FROM roles WHERE id = $1`, [roleB]);
    expect(rows[0].description).toBe('');
  });

  it("refuses a membership that points at another tenant's role", async () => {
    await expect(
      asContext({ tenantId: tenantA }, (c) =>
        c.query(
          `INSERT INTO memberships (tenant_id, user_id, role_id, updated_at) VALUES ($1, $2, $3, $4)`,
          [tenantA, userB, roleB, now()],
        ),
      ),
    ).rejects.toThrow(/foreign key/);
  });

  it('lets a signed-in user list their own tenants without choosing one first', async () => {
    const tenants = await asContext({ userId: multiUser }, (c) =>
      c.query(`SELECT id FROM tenants`),
    );
    expect(tenants.rows.map((r) => r.id).sort()).toEqual([tenantA, tenantB].sort());

    const single = await asContext({ userId: userA }, (c) => c.query(`SELECT id FROM tenants`));
    expect(single.rows).toEqual([{ id: tenantA }]);
  });

  it('does not let one user see memberships of a tenant they only belong to elsewhere', async () => {
    const rows = await asContext({ userId: userA }, (c) =>
      c.query(`SELECT tenant_id FROM memberships`),
    );
    expect(rows.rows.every((r) => r.tenant_id === tenantA)).toBe(true);
    expect(rows.rows).toHaveLength(1);
  });

  it('lets a user read only the role they hold, not other roles in their tenant', async () => {
    // A second role in tenant A that nobody in this test holds.
    const otherRole = randomUUID();
    await asContext({ tenantId: tenantA }, (c) =>
      c.query(
        `INSERT INTO roles (id, tenant_id, name, permissions, updated_at) VALUES ($1, $2, 'Auditor', ARRAY['audit:read'], $3)`,
        [otherRole, tenantA, now()],
      ),
    );
    const mine = await asContext({ userId: userA }, (c) => c.query(`SELECT id FROM roles`));
    expect(mine.rows).toEqual([{ id: roleA }]);

    const both = await asContext({ userId: multiUser }, (c) => c.query(`SELECT id FROM roles`));
    expect(both.rows.map((r) => r.id).sort()).toEqual([roleA, roleB].sort());
  });

  it('keeps the audit log append-only, even for the owner', async () => {
    await asContext({ tenantId: tenantA, userId: userA }, (c) =>
      c.query(
        `INSERT INTO audit_logs (tenant_id, actor_user_id, action, entity_type) VALUES ($1, $2, 'role.created', 'role')`,
        [tenantA, userA],
      ),
    );
    await expect(
      asContext({ tenantId: tenantA }, (c) => c.query(`UPDATE audit_logs SET action = 'x'`)),
    ).rejects.toThrow(/permission denied/);
    await expect(
      asContext({ tenantId: tenantA }, (c) => c.query(`DELETE FROM audit_logs`)),
    ).rejects.toThrow(/permission denied/);
    // The trigger still blocks a superuser/owner who bypasses grants and policies.
    await expect(admin.query(`UPDATE audit_logs SET action = 'x'`)).rejects.toThrow(/append-only/);
    await expect(admin.query(`DELETE FROM audit_logs`)).rejects.toThrow(/append-only/);
    await expect(admin.query(`TRUNCATE audit_logs`)).rejects.toThrow(/append-only/);
  });

  it('stores sessions for the API role, and lets it prune them', async () => {
    const family = randomUUID();
    const exp = new Date(Date.now() + 60_000).toISOString();
    const ins = await app.query(
      `INSERT INTO sessions (user_id, family_id, token_hash, expires_at) VALUES ($1, $2, $3, $4) RETURNING id`,
      [userA, family, `hash-${family}`, exp],
    );
    const upd = await app.query(`UPDATE sessions SET revoked_at = now() WHERE id = $1`, [
      ins.rows[0].id,
    ]);
    expect(upd.rowCount).toBe(1);
    await expect(
      app.query(
        `INSERT INTO sessions (user_id, family_id, token_hash, expires_at) VALUES ($1, $2, $3, $4)`,
        [
          userA,
          family,
          `hash-${family}`, // duplicate token hash
          exp,
        ],
      ),
    ).rejects.toThrow(/sessions_token_hash_key/);
    const del = await app.query(`DELETE FROM sessions WHERE id = $1`, [ins.rows[0].id]);
    expect(del.rowCount).toBe(1);
  });

  it('never lets the API delete users, and keeps emails lowercase', async () => {
    await expect(app.query(`DELETE FROM users WHERE id = $1`, [userA])).rejects.toThrow(
      /permission denied/,
    );
    await expect(
      app.query(
        `INSERT INTO users (email, name, updated_at) VALUES ('Mixed@Example.com', 'x', $1)`,
        [now()],
      ),
    ).rejects.toThrow(/users_email_lowercase_chk/);
  });

  it('isolates invitations per tenant and fails closed without a tenant', async () => {
    await asContext({ tenantId: tenantA }, (c) =>
      c.query(
        `INSERT INTO invitations (tenant_id, email, role_id, token_hash, expires_at)
         VALUES ($1, 'new@example.com', $2, 'inv-hash-a', now() + interval '1 day')`,
        [tenantA, roleA],
      ),
    );
    const mine = await asContext({ tenantId: tenantA }, (c) =>
      c.query(`SELECT * FROM invitations`),
    );
    expect(mine.rowCount).toBe(1);
    const theirs = await asContext({ tenantId: tenantB }, (c) =>
      c.query(`SELECT * FROM invitations`),
    );
    expect(theirs.rowCount).toBe(0);
    const none = await asContext({}, (c) => c.query(`SELECT * FROM invitations`));
    expect(none.rowCount).toBe(0);
    // A tenant cannot write an invitation into another tenant, or with another tenant's role.
    await expect(
      asContext({ tenantId: tenantB }, (c) =>
        c.query(
          `INSERT INTO invitations (tenant_id, email, role_id, token_hash, expires_at)
           VALUES ($1, 'x@example.com', $2, 'inv-hash-x', now() + interval '1 day')`,
          [tenantA, roleA],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      asContext({ tenantId: tenantB }, (c) =>
        c.query(
          `INSERT INTO invitations (tenant_id, email, role_id, token_hash, expires_at)
           VALUES ($1, 'y@example.com', $2, 'inv-hash-y', now() + interval '1 day')`,
          [tenantB, roleA],
        ),
      ),
    ).rejects.toThrow(/invitations_tenant_id_role_id_fkey/);
  });

  it('lets the API manage recovery codes and reset tokens (global tables)', async () => {
    await app.query(`INSERT INTO mfa_recovery_codes (user_id, code_hash) VALUES ($1, 'c1')`, [
      userA,
    ]);
    await expect(
      app.query(`INSERT INTO mfa_recovery_codes (user_id, code_hash) VALUES ($1, 'c1')`, [userA]),
    ).rejects.toThrow(/mfa_recovery_codes_user_id_code_hash_key/);
    await app.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1, 'r1', now())`,
      [userA],
    );
    const del = await app.query(`DELETE FROM password_reset_tokens WHERE token_hash = 'r1'`);
    expect(del.rowCount).toBe(1);
  });
});
