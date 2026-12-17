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
cp .env.example apps/api/.env
npm run db:up        # local Postgres
npm run dev:api      # http://localhost:4000/api/health
npm run dev:web      # http://localhost:3000
```

## Quality checks

```bash
npm run lint && npm run format:check && npm run typecheck && npm test && npm run build
```

## Roadmap

1. Foundation (monorepo, tooling, CI) ← current
2. Frontend refactor (router, data layer, forms, accessibility, dark mode)
3. Database (Prisma schema, migrations, RLS, seed)
4. Auth, tenants, users and RBAC
5. Feature modules, one page at a time
6. Production hardening (security, observability, tests)
7. Deploy: Vercel + Render + Neon, then AWS
