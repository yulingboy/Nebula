import Redis, { type RedisOptions } from 'ioredis';

export type RedisClient = Redis;

export function createRedisClient(url: string, options: RedisOptions = {}): Redis {
  return new Redis(url, {
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    lazyConnect: false,
    ...options,
  });
}

export function createRedisKeyPrefix(nodeEnv: string): string {
  const environment = nodeEnv === 'production' ? 'prod' : nodeEnv === 'test' ? 'test' : 'dev';
  return `workspace:${environment}:`;
}

export function redisKey(prefix: string, ...parts: Array<string | number>): string {
  return `${prefix}${parts.join(':')}`;
}
