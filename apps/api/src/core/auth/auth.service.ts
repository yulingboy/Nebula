import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createWorkspaceAuth, type AuthSessionEvent, type WorkspaceAuth } from '@workspace/auth';
import { PinoLogger } from 'nestjs-pino';
import { AuditService } from '../../modules/operations/audit/audit.service';
import { PrismaService } from '../database/prisma.service';
import { RedisService } from '../redis/redis.service';
import { getAuthBaseUrl, getTrustedOrigins } from '../config/env';

@Injectable()
export class AuthService {
  readonly instance: WorkspaceAuth;

  constructor(
    config: ConfigService,
    prisma: PrismaService,
    redis: RedisService,
    private readonly audit: AuditService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(AuthService.name);
    const env = {
      APP_URL: config.getOrThrow<string>('APP_URL'),
      BETTER_AUTH_URL: config.get<string>('BETTER_AUTH_URL'),
      TRUSTED_ORIGINS: config.get<string>('TRUSTED_ORIGINS') ?? '',
    };
    this.instance = createWorkspaceAuth({
      db: prisma.db,
      baseURL: getAuthBaseUrl(env),
      secret: config.getOrThrow<string>('BETTER_AUTH_SECRET'),
      trustedOrigins: getTrustedOrigins(env),
      secondaryStorage: redis.createAuthSecondaryStorage(),
      onSessionCreated: (event) => this.recordSessionEvent(event, 'auth.login', '登录成功'),
      onSessionDeleted: (event) =>
        this.recordSessionEvent(event, 'auth.session.ended', '会话结束（退出或撤销）'),
    });
  }

  private async recordSessionEvent(
    event: AuthSessionEvent,
    action: 'auth.login' | 'auth.session.ended',
    description: string,
  ): Promise<void> {
    try {
      await this.audit.record({
        actorId: event.userId,
        action,
        resourceType: 'SESSION',
        resourceId: event.sessionId,
        status: 'SUCCESS',
        description,
        ipAddress: event.ipAddress ?? null,
        userAgent: event.userAgent ?? null,
        metadata: { sessionId: event.sessionId },
      });
    } catch (error) {
      // 认证事件审计失败时输出运行错误，避免把合法登录变成不可诊断的 500。
      this.logger.error({ err: error, userId: event.userId }, '认证事件审计写入失败');
    }
  }

  get handler() {
    return this.instance.handler;
  }
}
