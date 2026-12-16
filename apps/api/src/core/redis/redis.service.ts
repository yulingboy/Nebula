import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import {
  createRedisClient,
  createRedisKeyPrefix,
  redisKey,
  type RedisClient,
} from '@workspace/redis';
import { ConfigService } from '@nestjs/config';
import { PinoLogger } from 'nestjs-pino';
import type { AuthSecondaryStorage } from '@workspace/auth';

const INCREMENT_SCRIPT = [
  "local value = redis.call('INCR', KEYS[1])",
  "if value == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end",
  'return value',
].join('\n');

@Injectable()
export class RedisService implements OnModuleDestroy {
  readonly client: RedisClient;
  readonly prefix: string;

  constructor(
    config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(RedisService.name);
    this.prefix = createRedisKeyPrefix(config.getOrThrow<string>('NODE_ENV'));
    this.client = createRedisClient(config.getOrThrow<string>('REDIS_URL'));
    this.client.on('error', (error: Error) => {
      this.logger.warn({ err: error }, 'Redis 连接异常');
    });
  }

  key(...parts: Array<string | number>): string {
    return redisKey(this.prefix, ...parts);
  }

  async ping(): Promise<boolean> {
    try {
      return (await this.client.ping()) === 'PONG';
    } catch {
      return false;
    }
  }

  createAuthSecondaryStorage(): AuthSecondaryStorage {
    return {
      get: async (key) => this.client.get(this.key('auth', key)),
      set: async (key, value, ttl) => {
        if (ttl && ttl > 0) {
          await this.client.set(this.key('auth', key), value, 'EX', ttl);
        } else {
          await this.client.set(this.key('auth', key), value);
        }
        return null;
      },
      delete: async (key) => {
        await this.client.del(this.key('auth', key));
        return null;
      },
      getAndDelete: async (key) => this.client.getdel(this.key('auth', key)),
      increment: async (key, ttl) =>
        Number(await this.client.eval(INCREMENT_SCRIPT, 1, this.key('auth', key), ttl)),
    };
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.client.quit();
    } catch {
      this.client.disconnect();
    }
  }
}
