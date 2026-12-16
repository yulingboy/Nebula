import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user';
import { AuthorizationService } from '../../../core/authorization/authorization.service';
import { PrismaService } from '../../../core/database/prisma.service';
import { AuditService } from '../../operations/audit/audit.service';
import { boardNotFound, getBoardAccess } from './board.shared';
import type { SetBoardAccessDto } from './dto/boards.dto';

@Injectable()
export class BoardAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly audit: AuditService,
  ) {}

  async setAccess(actor: AuthUser, id: string, input: SetBoardAccessDto) {
    return this.prisma.db.$transaction(async (tx) => {
      const board = await tx.board.findUnique({
        where: { id },
        include: { groupAccess: true },
      });
      if (!board) throw boardNotFound();
      const access = await getBoardAccess(this.authorization, actor.id, board);
      if (!access.canView) throw boardNotFound();
      if (!access.canManage) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: '更新看板授权需要 MANAGE 权限',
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
          message: '看板授权包含不存在的群组',
        });
      }
      if (groups.some((group) => group.systemKey === 'guests')) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'GUESTS_NOT_SUPPORTED',
          message: 'Guests 匿名公开授权当前未启用，请使用用户群组',
        });
      }
      const before = board.groupAccess.map((grant) => ({
        groupId: grant.groupId,
        level: grant.level,
      }));
      await tx.boardGroupAccess.deleteMany({
        where: { boardId: id, groupId: { notIn: groupIds } },
      });
      for (const grant of input.grants) {
        await tx.boardGroupAccess.upsert({
          where: { boardId_groupId: { boardId: id, groupId: grant.groupId } },
          update: { level: grant.level },
          create: { boardId: id, groupId: grant.groupId, level: grant.level },
        });
      }
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'board.access.update',
          resourceType: 'BOARD',
          resourceId: id,
          resourceName: board.name,
          status: 'SUCCESS',
          description: '更新看板群组授权',
          before: { grants: before },
          after: { grants: input.grants },
        },
        tx,
      );
      return { success: true, grants: input.grants };
    });
  }
}
