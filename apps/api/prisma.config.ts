import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// The Prisma CLI (migrate, seed) connects as the database OWNER. The running API connects as the
// restricted `nexus_app` role instead (DATABASE_URL), which is what makes row-level security apply.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Empty fallback lets `prisma generate` work on a fresh checkout/CI without a database.
    url: process.env.DATABASE_ADMIN_URL ?? '',
  },
});
