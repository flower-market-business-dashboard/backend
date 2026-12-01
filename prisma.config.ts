import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'ts-node --transpile-only prisma/seed.ts',
  },
  datasource: {
    // Optional here so `prisma generate` (postinstall) works before .env exists.
    // migrate / seed will fail with a clear error if it's missing.
    url: process.env.DATABASE_URL ?? '',
  },
});
