import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@workspace/database';
import { getPagination } from '../../../common/dto/pagination.dto';
import type { AuthUser } from '../../../common/types/auth-user';
import { AuthService } from '../../../core/auth/auth.service';
import { PrismaService } from '../../../core/database/prisma.service';
import { AuditService } from '../../operations/audit/audit.service';
import type { SessionQueryDto } from './dto/sessions.dto';

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
  ) {}

  async list(query: SessionQueryDto, currentSessionId: string) {
    const now = new Date();
    const where: Prisma.SessionWhereInput = {};
    if (query.userId) where.userId = query.userId;
    if (query.active === true) where.expiresAt = { gt: now };
    if (query.active === false) where.expiresAt = { lte: now };
    if (query.search) {
      where.OR = [
        { user: { name: { contains: query.search, mode: 'insensitive' } } },
        { user: { email: { contains: query.search, mode: 'insensitive' } } },
        { ipAddress: { contains: query.search, mode: 'insensitive' } },
        { userAgent: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const [sessions, total] = await Promise.all([
      this.prisma.db.session.findMany({
        where,
        select: {
          id: true,
          userId: true,
          createdAt: true,
          updatedAt: true,
          expiresAt: true,
          ipAddress: true,
          userAgent: true,
          user: { select: { name: true, email: true, disabledAt: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.db.session.count({ where }),
    ]);
    return {
      items: sessions.map(({ user, ...session }) => ({
        ...session,
        userName: user.name,
        userEmail: user.email,
        userDisabled: Boolean(user.disabledAt),
        active: session.expiresAt > now,
        isCurrent: session.id === currentSessionId,
      })),
      pagination: getPagination(query.page, query.pageSize, total),
    };
  }

  async revoke(actor: AuthUser, id: string) {
    const target = await this.prisma.db.session.findUnique({
      where: { id },
      select: {
        id: true,
        token: true,
        userId: true,
        user: { select: { name: true, email: true } },
      },
    });
    if (!target) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'SESSION_NOT_FOUND',
        message: '会话不存在或已失效',
      });
    }
    // 使用 Better Auth 的 internal adapter 删除会话，让认证钩子与 Cookie 逻辑
    // 仍由 Better Auth 统一处理，而不是直接操作其 token 字段。
    const authContext = await this.auth.instance.$context;
    await authContext.internalAdapter.deleteSession(target.token);
    await this.audit.record({
      actorId: actor.id,
      actorName: actor.name,
      action: 'session.revoke',
      resourceType: 'SESSION',
      resourceId: target.id,
      resourceName: target.user.email,
      status: 'SUCCESS',
      description: '管理员撤销用户会话',
      metadata: { targetUserId: target.userId, targetUserName: target.user.name },
    });
    return { success: true };
  }
}
