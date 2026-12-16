import { config as loadEnv } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { defineConfig, env } from 'prisma/config';

// 本地开发读取仓库根目录的 .env；容器环境直接注入环境变量。
loadEnv({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

export default defineConfig({
  schema: 'prisma/schema',
  migrations: {
    path: 'prisma/migrations',
    seed: 'bun prisma/seed/index.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
