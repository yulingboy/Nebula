import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service';
import { RedisService } from '../../../core/redis/redis.service';
import { systemLogBuffer } from '../../../core/logger/system-log-buffer';

export interface HealthCheckResult {
  ok: boolean;
  checks: {
    database: { ok: boolean; latencyMs: number | null; error?: string };
    redis: { ok: boolean; latencyMs: number | null; error?: string };
  };
  timestamp: string;
}

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async checkHealth(): Promise<HealthCheckResult> {
    let databaseOk = false;
    let databaseLatency: number | null = null;
    let databaseError: string | undefined;
    const dbStarted = performance.now();
    try {
      await this.prisma.db.$queryRaw`SELECT 1`;
      databaseOk = true;
    } catch {
      databaseError = 'PostgreSQL 不可用';
    } finally {
      databaseLatency = Math.round(performance.now() - dbStarted);
    }

    let redisOk = false;
    let redisLatency: number | null = null;
    let redisError: string | undefined;
    const redisStarted = performance.now();
    try {
      redisOk = await this.redis.ping();
      if (!redisOk) redisError = 'Redis 未返回 PONG';
    } catch {
      redisError = 'Redis 不可用';
    } finally {
      redisLatency = Math.round(performance.now() - redisStarted);
    }
    return {
      ok: databaseOk && redisOk,
      checks: {
        database: {
          ok: databaseOk,
          latencyMs: databaseLatency,
          ...(databaseError ? { error: databaseError } : {}),
        },
        redis: {
          ok: redisOk,
          latencyMs: redisLatency,
          ...(redisError ? { error: redisError } : {}),
        },
      },
      timestamp: new Date().toISOString(),
    };
  }

  async detailedHealth() {
    const health = await this.checkHealth();
    const memory = process.memoryUsage();
    return {
      ...health,
      version: process.env.npm_package_version ?? '0.1.0',
      uptimeSeconds: Math.floor(process.uptime()),
      runtime: {
        name: process.versions.bun ? 'Bun' : 'Node.js',
        version: process.versions.bun ?? process.version,
        platform: process.platform,
        arch: process.arch,
      },
      memory: {
        rssBytes: memory.rss,
        heapUsedBytes: memory.heapUsed,
        heapTotalBytes: memory.heapTotal,
      },
      logBuffer: {
        capacity: systemLogBuffer.capacity,
        captured: systemLogBuffer.size(),
        persistent: false,
      },
      timestamp: new Date().toISOString(),
    };
  }

  queryLogs(options: { level?: string; search?: string; limit: number; before?: number }) {
    const items = systemLogBuffer.list({ ...options, limit: options.limit + 1 });
    const more = items.length > options.limit;
    if (more) items.pop();
    return {
      items,
      nextBefore: more ? items.at(-1)?.id : undefined,
      buffer: {
        capacity: systemLogBuffer.capacity,
        captured: systemLogBuffer.size(),
        persistent: false,
      },
      notice: `当前 API 进程最多保留 ${systemLogBuffer.capacity} 条日志，重启后清空。`,
    };
  }
}
