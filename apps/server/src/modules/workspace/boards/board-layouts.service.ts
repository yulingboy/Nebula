import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import type { Prisma } from '@workspace/database';
import type { AuthUser } from '../../../common/types/auth-user';
import { AuthorizationService } from '../../../core/authorization/authorization.service';
import { PrismaService } from '../../../core/database/prisma.service';
import { AuditService } from '../../operations/audit/audit.service';
import { boardNotFound, getBoardAccess } from './board.shared';
import { normalizeLayoutBreakpoints, parseLayoutInput } from './board-layout.schema';
import type { SaveBoardLayoutDto } from './dto/boards.dto';

@Injectable()
export class BoardLayoutsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly audit: AuditService,
  ) {}

  async saveLayout(actor: AuthUser, id: string, input: SaveBoardLayoutDto) {
    const parsed = parseLayoutInput(input);

    return this.prisma.db.$transaction(async (tx) => {
      const board = await tx.board.findUnique({
        where: { id },
        include: { groupAccess: true, widgets: { select: { id: true, type: true } } },
      });
      if (!board) throw boardNotFound();
      const access = await getBoardAccess(this.authorization, actor.id, board);
      if (!access.canView) throw boardNotFound();
      if (!access.canEdit) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: '保存布局需要看板 EDIT 或 MANAGE 权限',
        });
      }

      const normalized = normalizeLayoutBreakpoints(parsed.breakpoints, board.widgets);
      const updated = await tx.board.updateMany({
        where: { id, revision: input.revision },
        data: { revision: { increment: 1 } },
      });
      if (updated.count === 0) {
        const current = await tx.board.findUnique({ where: { id }, select: { revision: true } });
        throw new ConflictException({
          statusCode: 409,
          code: 'BOARD_REVISION_CONFLICT',
          message: '看板已被其他人修改，请刷新后重新编辑',
          latestRevision: current?.revision ?? null,
        });
      }

      await tx.boardLayout.deleteMany({ where: { boardId: id } });
      for (const [breakpoint, items] of Object.entries(normalized)) {
        if (items.length === 0) continue;
        await tx.boardLayout.create({
          data: { boardId: id, breakpoint, layout: items as Prisma.InputJsonValue },
        });
      }
      const breakpointCounts = Object.fromEntries(
        Object.entries(normalized).map(([key, value]) => [key, value.length]),
      );
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'board.layout.save',
          resourceType: 'BOARD',
          resourceId: id,
          resourceName: board.name,
          status: 'SUCCESS',
          description: '保存看板布局',
          metadata: {
            previousRevision: input.revision,
            revision: input.revision + 1,
            breakpoints: breakpointCounts,
          },
        },
        tx,
      );
      return { revision: input.revision + 1, breakpoints: breakpointCounts };
    });
  }
}
