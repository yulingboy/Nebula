import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user';
import { AuthorizationService } from '../../../core/authorization/authorization.service';
import { PrismaService } from '../../../core/database/prisma.service';
import { AuditService } from '../../operations/audit/audit.service';
import { appNotFound, getAppAccess, groupSummarySelect } from './app.shared';
import type { SetAppAccessDto } from './dto/apps.dto';

@Injectable()
export class AppAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly audit: AuditService,
  ) {}

  async setAccess(actor: AuthUser, id: string, input: SetAppAccessDto) {
    return this.prisma.db.$transaction(async (tx) => {
      const app = await tx.app.findUnique({
        where: { id },
        include: {
          groupAccess: { include: { group: { select: groupSummarySelect } } },
        },
      });
      if (!app) throw appNotFound();
      const access = await getAppAccess(this.authorization, actor.id, app);
      if (!access.canView) throw appNotFound();
      if (!access.canManage) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: '需要 MANAGE 资源权限',
        });
      }
      const groupIds = input.grants.map((grant) => grant.groupId);
      const groups = await tx.group.findMany({
        where: { id: { in: groupIds } },
        select: { id: true, name: true, systemKey: true },
      });
      if (groups.length !== groupIds.length) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'GROUP_NOT_FOUND',
          message: '资源授权包含不存在的群组',
        });
      }
      if (groups.some((group) => group.systemKey === 'guests')) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'GUESTS_NOT_SUPPORTED',
          message: 'Guests 公开授权当前未启用，请使用用户群组',
        });
      }
      const before = app.groupAccess.map((grant) => ({
        groupId: grant.groupId,
        level: grant.level,
      }));
      await tx.appGroupAccess.deleteMany({ where: { appId: id, groupId: { notIn: groupIds } } });
      for (const grant of input.grants) {
        await tx.appGroupAccess.upsert({
          where: { appId_groupId: { appId: id, groupId: grant.groupId } },
          update: { level: grant.level },
          create: { appId: id, groupId: grant.groupId, level: grant.level },
        });
      }
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'app.access.update',
          resourceType: 'APP',
          resourceId: id,
          resourceName: app.name,
          status: 'SUCCESS',
          description: '更新应用群组授权',
          before: { grants: before },
          after: { grants: input.grants },
        },
        tx,
      );
      return { success: true, grants: input.grants };
    });
  }
}
