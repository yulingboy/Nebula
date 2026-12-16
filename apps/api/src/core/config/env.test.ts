import { describe, expect, test } from 'bun:test';
import { getTrustedOrigins, validateEnv } from './env';

const baseEnv = {
  NODE_ENV: 'test',
  PORT: '3000',
  APP_URL: 'http://localhost:5173',
  DATABASE_URL: 'postgresql://workspace:workspace@localhost:5432/workspace',
  REDIS_URL: 'redis://localhost:6379',
  BETTER_AUTH_SECRET: 'a'.repeat(48),
  INTEGRATION_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
  TRUSTED_ORIGINS: '',
  LOG_LEVEL: 'info',
  MEDIA_STORAGE_PATH: './data/media',
};

describe('environment validation', () => {
  test('accepts the development baseline and normalizes optional blanks', () => {
    const parsed = validateEnv({ ...baseEnv, SETUP_TOKEN: '', TRUST_PROXY: '' });
    expect(parsed.PORT).toBe(3000);
    expect(parsed.SETUP_TOKEN).toBeUndefined();
    expect(parsed.TRUST_PROXY).toBeUndefined();
  });

  test('rejects an invalid encryption key and short auth secret', () => {
    expect(() => validateEnv({ ...baseEnv, INTEGRATION_ENCRYPTION_KEY: 'not-a-key' })).toThrow();
    expect(() => validateEnv({ ...baseEnv, BETTER_AUTH_SECRET: 'short' })).toThrow();
  });

  test('trusted origins are deduplicated and trimmed', () => {
    expect(
      getTrustedOrigins({
        APP_URL: 'http://localhost:5173/',
        BETTER_AUTH_URL: 'http://localhost:3000',
        TRUSTED_ORIGINS: 'http://localhost:5173, https://workspace.example.com,',
      }),
    ).toEqual(['http://localhost:5173', 'http://localhost:3000', 'https://workspace.example.com']);
  });
});
