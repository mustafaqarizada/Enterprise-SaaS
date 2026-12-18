// Load apps/api/.env so the database integration tests run locally (they skip without it).
import 'dotenv/config';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`. Requires Vite 8, which ships this option.
  resolve: { tsconfigPaths: true },
  // NestJS injects dependencies using type metadata, which the transformer must emit.
  oxc: { decorator: { legacy: true, emitDecoratorMetadata: true } },
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
    // The database tests share one PostgreSQL role (nexus_app), so files run one after another.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
