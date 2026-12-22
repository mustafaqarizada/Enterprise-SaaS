import 'dotenv/config';
import { createHash } from 'node:crypto';
import pg from 'pg';
import { DEFAULT_ROLES } from '../src/auth/permissions.js';

/**
 * Development seed data: two demo tenants with roles, users and memberships.
 * Idempotent (safe to run repeatedly). Connects as the database owner, but still sets the tenant
 * context before every tenant-owned write so it exercises the same row-level-security policies
 * as the API. Users have no password: use "Forgot password?" to set one.
 */

// One source of truth for default roles: the same list new organizations get at sign-up.
const ROLES = DEFAULT_ROLES.map((r) => ({ ...r, permissions: [...r.permissions] }));

const TENANTS = [
  {
    slug: 'acme-global',
    name: 'Acme Global Inc.',
    plan: 'enterprise',
    region: 'us-east-1',
    contacts: [
      [
        'Dr. Aris Thorne',
        'VP Infrastructure',
        'OmniRetail Direct',
        'ENTERPRISE',
        'Negotiation',
        420000,
      ],
      ['Elena Petrova', 'VP Engineering', 'Vanguard Bio Labs', 'LEAD', 'Security Review', 185000],
      [
        'Marcus Hale',
        'Head of Infrastructure',
        'HyperScale Cloud',
        'PARTNER',
        'Qualification',
        310000,
      ],
      ['Priya Nair', 'Director of Security', 'Northwind Health', 'AT_RISK', 'Discovery', 92000],
    ] as [string, string, string, string, string, number][],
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
    contacts: [] as [string, string, string, string, string, number][],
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

        let ownerId: string | undefined;
        for (const p of t.people) {
          const user = await client.query<{ id: string }>(
            `INSERT INTO users (email, name, status, updated_at)
             VALUES ($1, $2, 'ACTIVE', now())
             ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, updated_at = now()
             RETURNING id`,
            [p.email.toLowerCase(), p.name],
          );
          ownerId ??= user.rows[0].id;
          await client.query(
            `INSERT INTO memberships (tenant_id, user_id, role_id, status, joined_at, updated_at)
             VALUES ($1, $2, $3, 'ACTIVE', now(), now())
             ON CONFLICT (tenant_id, user_id) DO UPDATE SET role_id = EXCLUDED.role_id, updated_at = now()`,
            [tenantId, user.rows[0].id, roleIds.get(p.role)],
          );
        }

        // Demo contacts, only for an organization that has none yet (keeps re-runs idempotent).
        const existing = await client.query(`SELECT 1 FROM crm_contacts LIMIT 1`);
        if (existing.rowCount === 0) {
          for (const [name, title, company, segment, stage, arr] of t.contacts) {
            await client.query(
              `INSERT INTO crm_contacts (tenant_id, name, title, company, segment, stage, arr, owner_id, updated_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now())`,
              [tenantId, name, title, company, segment, stage, arr, ownerId],
            );
          }
        }

        // Demo project with a few tasks, only for an organization that has none yet.
        const hasProject = await client.query(`SELECT 1 FROM projects LIMIT 1`);
        if (hasProject.rowCount === 0 && t.contacts.length > 0) {
          const project = await client.query<{ id: string }>(
            `INSERT INTO projects (tenant_id, name, description, due_date, updated_at)
             VALUES ($1, 'Platform migration', 'Move the core services to the new cloud region.', current_date + 60, now())
             RETURNING id`,
            [tenantId],
          );
          const demoTasks: [string, string, string][] = [
            ['Inventory current services', 'DONE', 'NORMAL'],
            ['Set up staging environment', 'IN_PROGRESS', 'HIGH'],
            ['Plan the data cutover', 'BACKLOG', 'URGENT'],
            ['Security review of the new network', 'IN_REVIEW', 'HIGH'],
          ];
          for (const [title, status, priority] of demoTasks) {
            await client.query(
              `INSERT INTO tasks (tenant_id, project_id, title, status, priority, assignee_id, updated_at)
               VALUES ($1, $2, $3, $4, $5, $6, now())`,
              [tenantId, project.rows[0].id, title, status, priority, ownerId],
            );
          }
        }

        // Demo money, only for an organization that has none yet.
        const hasInvoice = await client.query(`SELECT 1 FROM invoices LIMIT 1`);
        if (hasInvoice.rowCount === 0 && t.contacts.length > 0) {
          const demoInvoices: [string, string, number, string, number, number | null][] = [
            // number, customer, cents, status, issued N days ago, paid N days ago
            ['INV-0001', 'OmniRetail Direct', 4200000, 'PAID', 70, 50],
            ['INV-0002', 'HyperScale Cloud', 3100000, 'SENT', 45, null],
            ['INV-0003', 'Vanguard Bio Labs', 1850000, 'SENT', 10, null],
            ['INV-0004', 'Northwind Health', 920000, 'DRAFT', 2, null],
          ];
          for (const [number, customer, cents, status, issuedAgo, paidAgo] of demoInvoices) {
            await client.query(
              `INSERT INTO invoices (tenant_id, number, customer, amount_cents, status, issued_on, due_on, paid_on, updated_at)
               VALUES ($1, $2, $3, $4, $5, current_date - $6::int, current_date - $6::int + 30,
                       CASE WHEN $7::int IS NULL THEN NULL ELSE current_date - $7::int END, now())`,
              [tenantId, number, customer, cents, status, issuedAgo, paidAgo],
            );
          }
          const demoExpenses: [string, string, string, number, number][] = [
            ['Cloud hosting', 'AWS', 'SOFTWARE', 640000, 12],
            ['Team offsite', 'Lakeside Hotel', 'TRAVEL', 1150000, 30],
            ['Conference booth', 'DevSummit', 'MARKETING', 480000, 21],
          ];
          for (const [description, vendor, category, cents, ago] of demoExpenses) {
            await client.query(
              `INSERT INTO expenses (tenant_id, description, vendor, category, amount_cents, spent_on, updated_at)
               VALUES ($1, $2, $3, $4, $5, current_date - $6::int, now())`,
              [tenantId, description, vendor, category, cents, ago],
            );
          }
        }

        // Demo documents, only for an organization that has none yet.
        const hasDocument = await client.query(`SELECT 1 FROM documents LIMIT 1`);
        if (hasDocument.rowCount === 0 && t.contacts.length > 0) {
          const demoDocs: [string, string, string, string][] = [
            [
              'Information security policy',
              'POLICY',
              'PUBLISHED',
              'All staff must use two-factor authentication.\nAccess is granted on a least-privilege basis and reviewed every quarter.',
            ],
            [
              'Master services agreement: OmniRetail Direct',
              'CONTRACT',
              'PUBLISHED',
              'Draft terms for the annual renewal. Pending legal review.',
            ],
            [
              'Q4 customer health report',
              'REPORT',
              'DRAFT',
              'Summary of renewals and at-risk accounts.',
            ],
          ];
          for (const [title, category, status, body] of demoDocs) {
            await client.query(
              `INSERT INTO documents (tenant_id, title, category, status, body, author_id, updated_at)
               VALUES ($1, $2, $3, $4, $5, $6, now())`,
              [tenantId, title, category, status, body, ownerId],
            );
          }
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
