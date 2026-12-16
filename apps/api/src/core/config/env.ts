import { z } from 'zod';

const logLevels = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  APP_URL: z.string().url(),
  BETTER_AUTH_URL: z.string().url().optional(),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET 至少需要 32 个字符'),
  INTEGRATION_ENCRYPTION_KEY: z.string().refine((value) => {
    try {
      return Buffer.from(value, 'base64').length === 32;
    } catch {
      return false;
    }
  }, 'INTEGRATION_ENCRYPTION_KEY 必须是 base64 编码的 32 字节密钥'),
  SETUP_TOKEN: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().min(16).optional(),
  ),
  TRUSTED_ORIGINS: z.string().default(''),
  TRUST_PROXY: z.preprocess((value) => (value === '' ? undefined : value), z.string().optional()),
  LOG_LEVEL: z.enum(logLevels).default('info'),
  MEDIA_STORAGE_PATH: z.string().default('./data/media'),
  SWAGGER_ENABLED: z.enum(['true', 'false']).optional(),
  API_INTERNAL_URL: z.string().url().optional(),
});

export type Environment = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Environment {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`环境变量校验失败：${details}`);
  }
  return parsed.data;
}

export function getAuthBaseUrl(env: Pick<Environment, 'APP_URL' | 'BETTER_AUTH_URL'>): string {
  return env.BETTER_AUTH_URL ?? env.APP_URL;
}

export function getTrustedOrigins(
  env: Pick<Environment, 'APP_URL' | 'BETTER_AUTH_URL' | 'TRUSTED_ORIGINS'>,
): string[] {
  const values = [env.APP_URL, env.BETTER_AUTH_URL, ...env.TRUSTED_ORIGINS.split(',')]
    .map((value) => value?.trim().replace(/\/$/, ''))
    .filter((value): value is string => Boolean(value));
  return [...new Set(values)];
}
