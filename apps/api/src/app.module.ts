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
import { AuditModule } from './modules/audit/audit.module';
import { AppsModule } from './modules/apps/apps.module';
import { BoardsModule } from './modules/boards/boards.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { GroupsModule } from './modules/groups/groups.module';
import { IconsModule } from './modules/icons/icons.module';
import { InvitationsModule } from './modules/invitations/invitations.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { PermissionsModule } from './modules/permissions/permissions.module';
import { SessionsModule } from './modules/sessions/sessions.module';
import { SettingsModule } from './modules/settings/settings.module';
import { SetupModule } from './modules/setup/setup.module';
import { SystemModule } from './modules/system/system.controller';
import { UsersModule } from './modules/users/users.module';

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
    AuditModule,
    AuthModule,
    SetupModule,
    UsersModule,
    InvitationsModule,
    GroupsModule,
    PermissionsModule,
    SessionsModule,
    AppsModule,
    BoardsModule,
    SettingsModule,
    SystemModule,
    JobsModule,
    DashboardModule,
    IconsModule,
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
