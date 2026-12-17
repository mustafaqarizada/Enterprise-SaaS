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
cp .env.example apps/api/.env     # API settings
npm run db:up                     # local Postgres (needs Docker Desktop running)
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

## Troubleshooting

**Port 5432 already in use.** Pick a free port, for example 5436, and set it in both files:
`POSTGRES_PORT=5436` in `.env`, and the same number in `DATABASE_URL` in `apps/api/.env`.
Then run `npm run db:down` and `npm run db:up` again.

**Windows PowerShell.** Use `Copy-Item .env.example .env` and `Copy-Item .env.example apps/api/.env`.
