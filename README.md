# Nexus Enterprise

Multi-tenant enterprise operations, governance, revenue and developer gateway platform.

## Structure

| Path              | What it is                                                                 |
| ----------------- | -------------------------------------------------------------------------- |
| `apps/web`        | React 19 + Vite + Tailwind v4 frontend                                     |
| `apps/api`        | NestJS API (PostgreSQL + Prisma, tenant isolation with row-level security) |
| `packages/shared` | TypeScript contracts shared by web and api                                 |
| `docs/design`     | Original Stitch HTML design references                                     |

## Getting started

Requires Node 22 and Docker.

```bash
npm install
cp .env.example .env              # Docker Compose settings
cp .env.example apps/api/.env     # API + database settings
npm run db:up                     # local Postgres (needs Docker Desktop running)
npm run db:migrate                # create the app role, then apply migrations
npm run db:seed                   # demo tenants, roles and users
npm run dev                       # API (http://localhost:4000/api/health) and web (http://localhost:3000) together
```

You can also run them separately in two terminals with `npm run dev:api` and `npm run dev:web`.
If the API prints an error about a missing or too short value, fix `apps/api/.env` (the secret
`JWT_ACCESS_SECRET` needs at least 32 characters, and the password in `DATABASE_URL` must equal
`APP_DB_PASSWORD`).

## Database

PostgreSQL with Prisma. Tenants share tables; every tenant-owned row has a `tenant_id` and
PostgreSQL **row-level security** enforces isolation in the database itself, not just in code.

- The API connects as the restricted `nexus_app` role (`DATABASE_URL`). It cannot bypass security
  policies and cannot delete users or edit audit logs.
- Migrations, seed and role setup use the owner account (`DATABASE_ADMIN_URL`) and never run in the API.
- Tenant-owned queries go through `PrismaService.withTenant({ tenantId }, tx => ...)`. A query outside
  it sees no tenant data (fails closed).
- New tenant-owned table checklist: `tenant_id` column, `ENABLE` + `FORCE ROW LEVEL SECURITY`, a
  `tenant_id` policy, and a least-privilege `GRANT` to `nexus_app`, all in the migration.
- `npm test` includes integration tests that try to break isolation. They run when
  `DATABASE_ADMIN_URL` is set.

## Authentication

The API has its own accounts (no third-party provider).

- Passwords are hashed with argon2id. Sign-up creates an organization plus its Owner.
- A 15-minute access token and a 30-day refresh token live in `httpOnly` cookies, so page scripts never see them.
- Refresh tokens rotate on every use. Replaying an old one revokes the whole session family (theft detection).
- 5 wrong passwords lock the account for 15 minutes; credential routes are also rate limited per IP.
- Browser writes must come from an origin listed in `CORS_ORIGINS` (CSRF defence).
- Every route requires login unless marked `@Public()`; use `@RequirePermissions('resource:action')` for roles.

- **Two-factor (TOTP):** any authenticator app. Secrets are encrypted in the database; codes work once; 10 one-time recovery codes. Turning it off needs the password and a code. Wrong codes count toward the same lockout.
- **Password reset:** emailed single-use link, valid 1 hour; resetting signs the user out everywhere. The endpoint never reveals whether an email has an account.
- **Invitations:** emailed 7-day link; you cannot invite someone with more access than you hold.
- **Email:** until a provider is chosen, emails are printed in the API log (look for `[Mail]`).

Endpoints: `POST /api/auth/register|login|refresh|logout|switch-tenant|forgot-password|reset-password`, `POST /api/auth/mfa/setup|enable|login|disable`, `GET /api/auth/me`, `GET /api/roles`, `GET|POST /api/invitations`, `DELETE /api/invitations/:id`, `POST /api/invitations/accept`.
Add `JWT_ACCESS_SECRET` (32+ characters) to `apps/api/.env` — see `.env.example`.

## Using the app

1. `npm run db:up`, `npm run db:migrate`, then `npm run dev:api` and `npm run dev:web`.
2. Open http://localhost:3000. You land on the sign-in page.
3. **Create an organization** from the sign-in page (or run `npm run db:seed` for demo organizations; their users have no password yet, so on the sign-in page use "Forgot password?" with e.g. `s.chen@acme-global.com`: the reset link is printed in the API terminal).
4. Account security (two-factor) is under your name at the bottom of the sidebar.

## Quality checks

```bash
npm run lint && npm run format:check && npm run typecheck && npm test && npm run build
```

## Roadmap

1. Foundation (monorepo, tooling, CI) ✓
2. Frontend refactor (router, data layer, forms, accessibility, dark mode) ✓
3. Database (Prisma schema, migrations, RLS, seed) ✓
4. Auth, tenants, users and RBAC ✓
5. Feature modules, one page at a time ← current (Analytics, Settings and developer pages remain)
6. Production hardening (security, observability, tests)
7. Deploy: Vercel + Render + Neon, then AWS

## Troubleshooting

**Port 5432 already in use.** Pick a free port, for example 5436, and set it in both files:
`POSTGRES_PORT=5436` in `.env`, and the same number in `DATABASE_URL` in `apps/api/.env`.
Then run `npm run db:down` and `npm run db:up` again.

**"Role nexus_app does not exist".** Run `npm run db:migrate` (it creates the role first), not `prisma migrate` directly.

**Windows PowerShell.** Use `Copy-Item .env.example .env` and `Copy-Item .env.example apps/api/.env`.
