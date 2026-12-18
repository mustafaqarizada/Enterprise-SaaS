import 'dotenv/config';
import { createHash } from 'node:crypto';
import pg from 'pg';

/**
 * Development seed data: two demo tenants with roles, users and memberships.
 * Idempotent (safe to run repeatedly). Connects as the database owner, but still sets the tenant
 * context before every tenant-owned write so it exercises the same row-level-security policies
 * as the API. Users have no password yet: authentication arrives in Phase 4.
 */

type RoleSeed = { name: string; description: string; permissions: string[] };

const ROLES: RoleSeed[] = [
  { name: 'Owner', description: 'Full control of the organization.', permissions: ['*'] },
  {
    name: 'Admin',
    description: 'Manages people, roles and integrations.',
    permissions: [
      'users:read',
      'users:write',
      'roles:read',
      'roles:write',
      'audit:read',
      'settings:write',
    ],
  },
  {
    name: 'Auditor',
    description: 'Read-only access to security and compliance data.',
    permissions: ['users:read', 'roles:read', 'audit:read', 'finance:read'],
  },
  {
    name: 'Member',
    description: 'Standard workspace access.',
    permissions: ['users:read', 'projects:write', 'crm:write'],
  },
];

const TENANTS = [
  {
    slug: 'acme-global',
    name: 'Acme Global Inc.',
    plan: 'enterprise',
    region: 'us-east-1',
    people: [
      { name: 'Dr. Sarah Chen', email: 's.chen@acme-global.com', role: 'Owner' },
      { name: 'Marcus Vance', email: 'm.vance@acme-global.com', role: 'Auditor' },
      { name: 'Elena Rostova', email: 'e.rostova@acme-global.com', role: 'Admin' },
      { name: 'Amara Patel', email: 'a.patel@acme-global.com', role: 'Member' },
    ],
  },
  {
    slug: 'cyberdyne-systems',
    name: 'Cyberdyne Systems GmbH',
    plan: 'scale',
    region: 'eu-central-1',
    people: [{ name: 'Lena Fischer', email: 'l.fischer@cyberdyne.example', role: 'Owner' }],
  },
];

/** Stable UUID per slug, so re-runs find the same tenant without needing to read it first. */
function tenantIdFor(slug: string): string {
  const h = createHash('sha256').update(`nexus:tenant:${slug}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

async function setContext(client: pg.Client, tenantId: string) {
  await client.query(
    `SELECT set_config('app.tenant_id', $1, true), set_config('app.user_id', '', true)`,
    [tenantId],
  );
}

async function main() {
  const adminUrl = process.env.DATABASE_ADMIN_URL;
  if (!adminUrl) throw new Error('DATABASE_ADMIN_URL must be set (see .env.example).');
  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();

  try {
    for (const t of TENANTS) {
      await client.query('BEGIN');
      try {
        const tenantId = tenantIdFor(t.slug);
        await setContext(client, tenantId);

        await client.query(
          `INSERT INTO tenants (id, name, slug, plan, region, status, updated_at)
           VALUES ($1, $2, $3, $4, $5, 'ACTIVE', now())
           ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, plan = EXCLUDED.plan, region = EXCLUDED.region, updated_at = now()`,
          [tenantId, t.name, t.slug, t.plan, t.region],
        );

        const roleIds = new Map<string, string>();
        for (const r of ROLES) {
          const res = await client.query<{ id: string }>(
            `INSERT INTO roles (tenant_id, name, description, permissions, is_system, updated_at)
             VALUES ($1, $2, $3, $4, true, now())
             ON CONFLICT (tenant_id, name) DO UPDATE SET description = EXCLUDED.description, permissions = EXCLUDED.permissions, updated_at = now()
             RETURNING id`,
            [tenantId, r.name, r.description, r.permissions],
          );
          roleIds.set(r.name, res.rows[0].id);
        }

        for (const p of t.people) {
          const user = await client.query<{ id: string }>(
            `INSERT INTO users (email, name, status, updated_at)
             VALUES ($1, $2, 'ACTIVE', now())
             ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, updated_at = now()
             RETURNING id`,
            [p.email.toLowerCase(), p.name],
          );
          await client.query(
            `INSERT INTO memberships (tenant_id, user_id, role_id, status, joined_at, updated_at)
             VALUES ($1, $2, $3, 'ACTIVE', now(), now())
             ON CONFLICT (tenant_id, user_id) DO UPDATE SET role_id = EXCLUDED.role_id, updated_at = now()`,
            [tenantId, user.rows[0].id, roleIds.get(p.role)],
          );
        }

        await client.query(
          `INSERT INTO audit_logs (tenant_id, action, entity_type, entity_id, metadata)
           VALUES ($1, 'tenant.seeded', 'tenant', $2, '{"source":"seed"}')`,
          [tenantId, tenantId],
        );
        await client.query('COMMIT');
        console.log(`Seeded ${t.name} (${t.people.length} people, ${ROLES.length} roles)`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }
  } finally {
    await client.end();
  }
}

await main();
