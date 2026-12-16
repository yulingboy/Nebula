import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@workspace/database';
import type { AuthorizationService } from '../../../core/authorization/authorization.service';
import type { BoardAccessLevelDto } from './dto/boards.dto';

type AccessLevel = BoardAccessLevelDto | 'NONE';

export const groupSummarySelect = {
  id: true,
  name: true,
  color: true,
  systemKey: true,
} as const;

/** 看板读模型所需的统一 include；列表与详情共用。 */
export function boardInclude() {
  return {
    owner: { select: { name: true } },
    groupAccess: { include: { group: { select: groupSummarySelect } } },
    layouts: true,
    widgets: { orderBy: { createdAt: 'asc' as const } },
    _count: { select: { widgets: true } },
  };
}

export type BoardWithRelations = Prisma.BoardGetPayload<{
  include: ReturnType<typeof boardInclude>;
}>;

export interface BoardAccessInfo {
  level: AccessLevel;
  canView: boolean;
  canEdit: boolean;
  canManage: boolean;
}

/** 资源级授权计算：所有者 / manage-all 为 MANAGE，公开看板为 VIEW，其余看群组 ACL。 */
export async function getBoardAccess(
  authorization: AuthorizationService,
  userId: string,
  board: {
    ownerId: string;
    visibility: 'PRIVATE' | 'PUBLIC';
    groupAccess: Array<{ groupId: string; level: BoardAccessLevelDto }>;
  },
): Promise<BoardAccessInfo> {
  const effective = await authorization.getEffectivePermissions(userId);
  const manageAll = effective.has('board:manage-all');
  const groupIds = new Set(await authorization.getUserGroupIds(userId));
  const levels: BoardAccessLevelDto[] = board.groupAccess
    .filter((grant) => groupIds.has(grant.groupId))
    .map((grant) => grant.level);
  if (board.ownerId === userId || manageAll) levels.push('MANAGE');
  if (board.visibility === 'PUBLIC') levels.push('VIEW');
  const level: AccessLevel = levels.includes('MANAGE')
    ? 'MANAGE'
    : levels.includes('EDIT')
      ? 'EDIT'
      : levels.includes('VIEW')
        ? 'VIEW'
        : 'NONE';
  return {
    level,
    canView: level !== 'NONE',
    canEdit: level === 'EDIT' || level === 'MANAGE',
    canManage: level === 'MANAGE',
  };
}

export function boardNotFound(): NotFoundException {
  return new NotFoundException({
    statusCode: 404,
    code: 'BOARD_NOT_FOUND',
    message: '看板不存在或无权访问',
  });
}

export function serializeBoard(board: BoardWithRelations, access: BoardAccessInfo) {
  return {
    id: board.id,
    name: board.name,
    slug: board.slug,
    description: board.description,
    ownerId: board.ownerId,
    ownerName: board.owner.name,
    visibility: board.visibility,
    revision: board.revision,
    createdAt: board.createdAt,
    updatedAt: board.updatedAt,
    canEdit: access.canEdit,
    canManage: access.canManage,
    widgetCount: board._count.widgets,
  };
}

export function serializeWidget(widget: {
  id: string;
  boardId: string;
  type: string;
  config: unknown;
  configVersion: number;
  appId: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: widget.id,
    boardId: widget.boardId,
    type: widget.type,
    config: widget.config,
    configVersion: widget.configVersion,
    appId: widget.appId,
    createdAt: widget.createdAt,
    updatedAt: widget.updatedAt,
  };
}

export function serializeBoardDetail(board: BoardWithRelations, access: BoardAccessInfo) {
  const layouts: Record<string, unknown> = {};
  for (const layout of board.layouts) {
    layouts[layout.breakpoint] = layout.layout;
  }
  return {
    ...serializeBoard(board, access),
    layouts,
    widgets: board.widgets.map((widget) => serializeWidget(widget)),
    access: board.groupAccess.map((grant) => ({
      groupId: grant.groupId,
      group: grant.group,
      level: grant.level,
    })),
  };
}
