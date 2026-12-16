import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import pino from 'pino';
import { LoggerModule } from 'nestjs-pino';
import { ClsModule } from 'nestjs-cls';
import { AppConfigModule } from './core/config/config.module';
import { AuthorizationModule } from './core/authorization/authorization.module';
import { AuthGuard } from './core/auth/auth.guard';
import { AuthModule } from './core/auth/auth.module';
import { OriginGuard } from './core/auth/origin.guard';
import { PermissionsGuard } from './core/auth/permissions.guard';
import { ContextModule } from './core/context/context.module';
import { PrismaModule } from './core/database/prisma.module';
import { systemLogBuffer } from './core/logger/system-log-buffer';
import { RedisModule } from './core/redis/redis.module';
import { RedisService } from './core/redis/redis.service';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { AccessModule } from './modules/access/access.module';
import { OperationsModule } from './modules/operations/operations.module';
import { WorkspaceModule } from './modules/workspace/workspace.module';

@Module({
  imports: [
    AppConfigModule,
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const stream = pino.multistream([
          { level: 'trace', stream: process.stdout },
          { level: 'trace', stream: systemLogBuffer },
        ]);
        return {
          pinoHttp: [
            {
              level: config.get<string>('LOG_LEVEL') ?? 'info',
              redact: {
                paths: [
                  'req.headers.cookie',
                  'req.headers.authorization',
                  'req.headers["x-setup-token"]',
                  'res.headers["set-cookie"]',
                ],
                censor: '[REDACTED]',
              },
              genReqId: (request: IncomingMessage) => {
                const candidate = (request as IncomingMessage & { requestId?: string }).requestId;
                return candidate ?? randomUUID();
              },
              customProps: (request: IncomingMessage) => ({
                requestId: (request as IncomingMessage & { requestId?: string }).requestId,
              }),
              autoLogging: {
                ignore: (request: IncomingMessage) =>
                  request.url === '/api/v1/health/live' || request.url === '/api/v1/health/ready',
              },
            },
            stream,
          ],
        };
      },
    }),
    ClsModule.forRoot({
      global: true,
      middleware: {
        mount: true,
        generateId: true,
        idGenerator: (request: { requestId?: string }) => request.requestId ?? randomUUID(),
        setup: (
          cls,
          request: { requestId?: string; ip?: string; headers?: Record<string, unknown> },
        ) => {
          cls.set('ipAddress', request.ip ?? null);
          const userAgent = request.headers?.['user-agent'];
          cls.set('userAgent', typeof userAgent === 'string' ? userAgent : null);
        },
      },
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService, RedisService],
      useFactory: (_config: ConfigService, redis: RedisService) => ({
        throttlers: [{ name: 'default', ttl: 60_000, limit: 120 }],
        storage: new ThrottlerStorageRedisService(redis.client),
        errorMessage: '请求过于频繁，请稍后再试',
      }),
    }),
    PrismaModule,
    RedisModule,
    ContextModule,
    AuthorizationModule,
    AuthModule,
    AccessModule,
    WorkspaceModule,
    OperationsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
