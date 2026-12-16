import { Injectable } from '@nestjs/common';
import type { Prisma } from '@workspace/database';
import type { AuthUser } from '../../common/types/auth-user';
import { AuthorizationService } from '../../core/authorization/authorization.service';
import { PrismaService } from '../../core/database/prisma.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
  ) {}

  async overview(user: AuthUser) {
    const effective = await this.authorization.getEffectivePermissions(user.id);
    const groupIds = await this.authorization.getUserGroupIds(user.id);
    const can = (permission: string) => effective.has(permission as never);

    const stats: Record<string, number | null> = {
      apps: null,
      boards: null,
      users: null,
      groups: null,
      activeSessions: null,
      pendingInvitations: null,
    };
    const now = new Date();
    const tasks: Array<Promise<unknown>> = [];

    if (can('app:list')) {
      const where: Prisma.AppWhereInput = effective.has('app:manage-all')
        ? {}
        : {
            OR: [
              { createdById: user.id },
              { groupAccess: { some: { groupId: { in: groupIds } } } },
            ],
          };
      tasks.push(this.prisma.db.app.count({ where }).then((count) => (stats.apps = count)));
    }
    if (can('board:list')) {
      const where: Prisma.BoardWhereInput = effective.has('board:manage-all')
        ? {}
        : {
            OR: [
              { ownerId: user.id },
              { visibility: 'PUBLIC' },
              { groupAccess: { some: { groupId: { in: groupIds } } } },
            ],
          };
      tasks.push(this.prisma.db.board.count({ where }).then((count) => (stats.boards = count)));
    }
    if (can('user:read')) {
      tasks.push(this.prisma.db.user.count().then((count) => (stats.users = count)));
      tasks.push(
        this.prisma.db.invitation
          .count({ where: { usedAt: null, expiresAt: { gt: now } } })
          .then((count) => (stats.pendingInvitations = count)),
      );
    }
    if (can('group:read')) {
      tasks.push(this.prisma.db.group.count().then((count) => (stats.groups = count)));
    }
    if (can('session:read')) {
      tasks.push(
        this.prisma.db.session
          .count({ where: { expiresAt: { gt: now } } })
          .then((count) => (stats.activeSessions = count)),
      );
    }
    await Promise.all(tasks);

    const recentAudit = can('audit:read')
      ? await this.prisma.db.auditLog.findMany({
          take: 6,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            action: true,
            actorName: true,
            resourceName: true,
            status: true,
            createdAt: true,
          },
        })
      : [];
    return { stats, recentAudit };
  }
}
