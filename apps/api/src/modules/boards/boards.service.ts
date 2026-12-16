import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@workspace/database';
import { getWidgetDefinition, validateWidgetConfig, WIDGET_DEFINITIONS } from '@workspace/widgets';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { getPagination } from '../../common/dto/pagination.dto';
import type { AuthUser } from '../../common/types/auth-user';
import { AuthorizationService } from '../../core/authorization/authorization.service';
import { PrismaService } from '../../core/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import type {
  BoardAccessLevelDto,
  BoardQueryDto,
  CreateBoardDto,
  CreateWidgetDto,
  SaveBoardLayoutDto,
  SetBoardAccessDto,
  UpdateBoardDto,
  UpdateWidgetDto,
} from './dto/boards.dto';

type AccessLevel = BoardAccessLevelDto | 'NONE';

const groupSummarySelect = { id: true, name: true, color: true, systemKey: true } as const;
const columnsByBreakpoint: Record<string, number> = { lg: 12, md: 10, sm: 6, xs: 4 };

const layoutItemSchema = z.object({
  i: z.string().uuid(),
  x: z.number().int().min(0).max(100),
  y: z.number().int().min(0).max(100_000),
  w: z.number().int().min(1).max(50),
  h: z.number().int().min(1).max(50),
});
const saveLayoutSchema = z.object({
  revision: z.number().int().min(1),
  breakpoints: z
    .partialRecord(z.enum(['lg', 'md', 'sm', 'xs']), z.array(layoutItemSchema).max(200))
    .refine((value) => Object.keys(value).length > 0, '至少需要一个断点布局'),
});

function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

@Injectable()
export class BoardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly audit: AuditService,
  ) {}

  private includeBoard(_userId: string) {
    return {
      owner: { select: { name: true } },
      groupAccess: { include: { group: { select: groupSummarySelect } } },
      layouts: true,
      widgets: { orderBy: { createdAt: 'asc' as const } },
      _count: { select: { widgets: true } },
    };
  }

  private async accessFor(
    userId: string,
    board: {
      ownerId: string;
      visibility: 'PRIVATE' | 'PUBLIC';
      groupAccess: Array<{ groupId: string; level: BoardAccessLevelDto }>;
    },
  ) {
    const effective = await this.authorization.getEffectivePermissions(userId);
    const manageAll = effective.has('board:manage-all');
    const groupIds = new Set(await this.authorization.getUserGroupIds(userId));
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

  private serializeBoard(
    board: Prisma.BoardGetPayload<{ include: ReturnType<BoardsService['includeBoard']> }>,
    access: Awaited<ReturnType<BoardsService['accessFor']>>,
  ) {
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

  private serializeWidget(widget: {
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

  private serializeBoardDetail(
    board: Prisma.BoardGetPayload<{ include: ReturnType<BoardsService['includeBoard']> }>,
    access: Awaited<ReturnType<BoardsService['accessFor']>>,
  ) {
    const layouts: Record<string, unknown> = {};
    for (const layout of board.layouts) {
      layouts[layout.breakpoint] = layout.layout;
    }
    return {
      ...this.serializeBoard(board, access),
      layouts,
      widgets: board.widgets.map((widget) => this.serializeWidget(widget)),
      access: board.groupAccess.map((grant) => ({
        groupId: grant.groupId,
        group: grant.group,
        level: grant.level,
      })),
    };
  }

  async list(userId: string, query: BoardQueryDto) {
    const effective = await this.authorization.getEffectivePermissions(userId);
    const manageAll = effective.has('board:manage-all');
    const groupIds = await this.authorization.getUserGroupIds(userId);
    const where: Prisma.BoardWhereInput = {};
    if (!manageAll) {
      where.OR = [
        { ownerId: userId },
        { visibility: 'PUBLIC' },
        { groupAccess: { some: { groupId: { in: groupIds } } } },
      ];
    }
    if (query.search) {
      where.AND = [
        {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
            { slug: { contains: query.search, mode: 'insensitive' } },
          ],
        },
      ];
    }
    const [boards, total] = await Promise.all([
      this.prisma.db.board.findMany({
        where,
        include: this.includeBoard(userId),
        orderBy: { updatedAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.db.board.count({ where }),
    ]);
    const items = await Promise.all(
      boards.map(async (board) => this.serializeBoard(board, await this.accessFor(userId, board))),
    );
    return { items, pagination: getPagination(query.page, query.pageSize, total) };
  }

  private notFound() {
    return new NotFoundException({
      statusCode: 404,
      code: 'BOARD_NOT_FOUND',
      message: '看板不存在或无权访问',
    });
  }

  private async findAccessible(userId: string, id: string) {
    const board = await this.prisma.db.board.findUnique({
      where: { id },
      include: this.includeBoard(userId),
    });
    if (!board) throw this.notFound();
    const access = await this.accessFor(userId, board);
    if (!access.canView) throw this.notFound();
    return { board, access };
  }

  async findOne(userId: string, id: string) {
    const { board, access } = await this.findAccessible(userId, id);
    return this.serializeBoardDetail(board, access);
  }

  private async uniqueSlug(
    tx: Prisma.TransactionClient | typeof this.prisma.db,
    requested: string | undefined,
    name: string,
    ignoreId?: string,
  ): Promise<string> {
    const base = requested ?? (slugify(name) || 'board');
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const candidate = attempt === 0 ? base : `${base}-${randomBytes(2).toString('hex')}`;
      const conflict = await tx.board.findFirst({
        where: { slug: candidate, ...(ignoreId ? { id: { not: ignoreId } } : {}) },
      });
      if (!conflict) return candidate;
      if (requested) {
        throw new ConflictException({
          statusCode: 409,
          code: 'BOARD_SLUG_TAKEN',
          message: '看板 slug 已被使用',
        });
      }
    }
    throw new ConflictException({
      statusCode: 409,
      code: 'BOARD_SLUG_TAKEN',
      message: '无法生成唯一看板 slug',
    });
  }

  async create(actor: AuthUser, input: CreateBoardDto) {
    return this.prisma.db.$transaction(async (tx) => {
      const slug = await this.uniqueSlug(tx, input.slug, input.name);
      const board = await tx.board.create({
        data: {
          name: input.name.trim(),
          description: input.description?.trim() || null,
          slug,
          visibility: input.visibility ?? 'PRIVATE',
          ownerId: actor.id,
        },
        include: this.includeBoard(actor.id),
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'board.create',
          resourceType: 'BOARD',
          resourceId: board.id,
          resourceName: board.name,
          status: 'SUCCESS',
          description: '创建看板',
          after: { name: board.name, slug: board.slug, visibility: board.visibility },
        },
        tx,
      );
      return this.serializeBoardDetail(board, await this.accessFor(actor.id, board));
    });
  }

  async update(actor: AuthUser, id: string, input: UpdateBoardDto) {
    return this.prisma.db.$transaction(async (tx) => {
      const board = await tx.board.findUnique({
        where: { id },
        include: {
          groupAccess: { include: { group: { select: groupSummarySelect } } },
          owner: { select: { name: true } },
          widgets: { orderBy: { createdAt: 'asc' } },
          layouts: true,
          _count: { select: { widgets: true } },
        },
      });
      if (!board) throw this.notFound();
      const access = await this.accessFor(actor.id, board);
      if (!access.canView) throw this.notFound();
      if (!access.canEdit) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: '需要看板 EDIT 或 MANAGE 权限',
        });
      }
      if (input.visibility !== undefined && !access.canManage) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: '修改公开状态需要看板 MANAGE 权限',
        });
      }
      const slug =
        input.slug !== undefined || input.name !== undefined
          ? await this.uniqueSlug(tx, input.slug, input.name ?? board.name, id)
          : undefined;
      const updated = await tx.board.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.description !== undefined
            ? { description: input.description.trim() || null }
            : {}),
          ...(slug !== undefined ? { slug } : {}),
          ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
        },
        include: this.includeBoard(actor.id),
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'board.update',
          resourceType: 'BOARD',
          resourceId: id,
          resourceName: updated.name,
          status: 'SUCCESS',
          description: '修改看板信息',
          before: {
            name: board.name,
            description: board.description,
            slug: board.slug,
            visibility: board.visibility,
          },
          after: {
            name: updated.name,
            description: updated.description,
            slug: updated.slug,
            visibility: updated.visibility,
          },
        },
        tx,
      );
      return this.serializeBoardDetail(updated, await this.accessFor(actor.id, updated));
    });
  }

  async remove(actor: AuthUser, id: string) {
    return this.prisma.db.$transaction(async (tx) => {
      const board = await tx.board.findUnique({
        where: { id },
        include: { groupAccess: true },
      });
      if (!board) throw this.notFound();
      const access = await this.accessFor(actor.id, board);
      if (!access.canView) throw this.notFound();
      if (!access.canManage) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: '删除看板需要 MANAGE 权限',
        });
      }
      await tx.board.delete({ where: { id } });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'board.delete',
          resourceType: 'BOARD',
          resourceId: id,
          resourceName: board.name,
          status: 'SUCCESS',
          description: '删除看板及其布局与组件实例',
          before: { name: board.name, slug: board.slug },
        },
        tx,
      );
      return { success: true };
    });
  }

  async setAccess(actor: AuthUser, id: string, input: SetBoardAccessDto) {
    return this.prisma.db.$transaction(async (tx) => {
      const board = await tx.board.findUnique({
        where: { id },
        include: { groupAccess: { include: { group: { select: groupSummarySelect } } } },
      });
      if (!board) throw this.notFound();
      const access = await this.accessFor(actor.id, board);
      if (!access.canView) throw this.notFound();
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

  async saveLayout(actor: AuthUser, id: string, input: SaveBoardLayoutDto) {
    const parsed = saveLayoutSchema.safeParse({
      revision: input.revision,
      breakpoints: input.breakpoints,
    });
    if (!parsed.success) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'INVALID_LAYOUT',
        message: parsed.error.issues
          .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
          .join('；'),
      });
    }
    return this.prisma.db.$transaction(async (tx) => {
      const board = await tx.board.findUnique({
        where: { id },
        include: {
          groupAccess: true,
          widgets: { select: { id: true, type: true } },
        },
      });
      if (!board) throw this.notFound();
      const access = await this.accessFor(actor.id, board);
      if (!access.canView) throw this.notFound();
      if (!access.canEdit) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: '保存布局需要看板 EDIT 或 MANAGE 权限',
        });
      }
      const widgetTypes = new Map(board.widgets.map((widget) => [widget.id, widget.type]));
      const normalized: Record<string, z.infer<typeof layoutItemSchema>[]> = {};
      for (const [breakpoint, items] of Object.entries(parsed.data.breakpoints)) {
        const columns = columnsByBreakpoint[breakpoint] ?? 0;
        const seen = new Set<string>();
        normalized[breakpoint] = items.map((item) => {
          const type = widgetTypes.get(item.i);
          if (!type) {
            throw new BadRequestException({
              statusCode: 400,
              code: 'WIDGET_NOT_ON_BOARD',
              message: `布局引用了不属于该看板的组件：${item.i}`,
            });
          }
          if (seen.has(item.i)) {
            throw new BadRequestException({
              statusCode: 400,
              code: 'DUPLICATE_LAYOUT_ITEM',
              message: `布局包含重复的组件：${item.i}`,
            });
          }
          seen.add(item.i);
          const definition = getWidgetDefinition(type);
          if (definition && (item.w < definition.minSize.w || item.h < definition.minSize.h)) {
            throw new BadRequestException({
              statusCode: 400,
              code: 'WIDGET_TOO_SMALL',
              message: `${definition.name} 最小尺寸为 ${definition.minSize.w}×${definition.minSize.h}`,
            });
          }
          if (item.x + item.w > columns) {
            throw new BadRequestException({
              statusCode: 400,
              code: 'LAYOUT_OUT_OF_BOUNDS',
              message: `${breakpoint} 布局列数为 ${columns}，组件 ${item.i} 超出边界`,
            });
          }
          return {
            i: item.i,
            x: item.x,
            y: item.y,
            w: item.w,
            h: item.h,
            ...(definition ? { minW: definition.minSize.w, minH: definition.minSize.h } : {}),
          };
        });
      }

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
            breakpoints: Object.fromEntries(
              Object.entries(normalized).map(([key, value]) => [key, value.length]),
            ),
          },
        },
        tx,
      );
      return {
        revision: input.revision + 1,
        breakpoints: Object.fromEntries(
          Object.entries(normalized).map(([key, value]) => [key, value.length]),
        ),
      };
    });
  }

  private async assertAppVisibleForWidget(
    userId: string,
    type: string,
    config: Record<string, unknown>,
  ) {
    if (type !== 'app-link') return;
    const appId = config.appId;
    if (typeof appId !== 'string' || !appId) return;
    const app = await this.prisma.db.app.findUnique({
      where: { id: appId },
      include: { groupAccess: { select: { groupId: true } } },
    });
    if (!app) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'APP_NOT_FOUND',
        message: '组件引用的应用不存在',
      });
    }
    const effective = await this.authorization.getEffectivePermissions(userId);
    const groupIds = new Set(await this.authorization.getUserGroupIds(userId));
    const canView =
      effective.has('app:manage-all') ||
      app.createdById === userId ||
      app.groupAccess.some((grant) => groupIds.has(grant.groupId));
    if (!canView) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'FORBIDDEN',
        message: '不能引用无权访问的应用',
      });
    }
  }

  async createWidget(actor: AuthUser, boardId: string, input: CreateWidgetDto) {
    const definition = getWidgetDefinition(input.type);
    if (!definition) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'WIDGET_TYPE_UNKNOWN',
        message: `未知组件类型：${input.type}`,
      });
    }
    const validation = validateWidgetConfig(input.type, input.config ?? definition.defaultConfig);
    if (!validation.success || !validation.data) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'INVALID_WIDGET_CONFIG',
        message: validation.error ?? '组件配置不合法',
      });
    }
    const configData = validation.data;
    await this.assertAppVisibleForWidget(actor.id, input.type, configData);
    return this.prisma.db.$transaction(async (tx) => {
      const board = await tx.board.findUnique({
        where: { id: boardId },
        include: { groupAccess: true },
      });
      if (!board) throw this.notFound();
      const access = await this.accessFor(actor.id, board);
      if (!access.canView) throw this.notFound();
      if (!access.canEdit) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: '添加组件需要看板 EDIT 或 MANAGE 权限',
        });
      }
      const updatedBoard = await tx.board.update({
        where: { id: boardId },
        data: { revision: { increment: 1 } },
        select: { revision: true },
      });
      const widget = await tx.widgetInstance.create({
        data: {
          boardId,
          type: input.type,
          config: configData as Prisma.InputJsonValue,
          configVersion: definition.configVersion,
          appId:
            input.type === 'app-link' && typeof configData.appId === 'string'
              ? configData.appId
              : null,
        },
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'widget.create',
          resourceType: 'WIDGET_INSTANCE',
          resourceId: widget.id,
          resourceName: definition.name,
          status: 'SUCCESS',
          description: '看板添加组件实例',
          metadata: { boardId, boardName: board.name, type: input.type },
          after: { type: input.type, config: configData },
        },
        tx,
      );
      return { widget: this.serializeWidget(widget), revision: updatedBoard.revision };
    });
  }

  private async findWidgetForEdit(userId: string, widgetId: string) {
    const widget = await this.prisma.db.widgetInstance.findUnique({
      where: { id: widgetId },
      include: { board: { include: { groupAccess: true } } },
    });
    if (!widget) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'WIDGET_NOT_FOUND',
        message: '组件实例不存在',
      });
    }
    const access = await this.accessFor(userId, widget.board);
    if (!access.canView) throw this.notFound();
    if (!access.canEdit) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'FORBIDDEN',
        message: '修改组件需要看板 EDIT 或 MANAGE 权限',
      });
    }
    return widget;
  }

  async updateWidget(actor: AuthUser, widgetId: string, input: UpdateWidgetDto) {
    const widget = await this.findWidgetForEdit(actor.id, widgetId);
    const definition = getWidgetDefinition(widget.type);
    if (!definition) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'WIDGET_TYPE_UNKNOWN',
        message: `未知组件类型：${widget.type}`,
      });
    }
    const merged = {
      ...((widget.config as Record<string, unknown> | null) ?? {}),
      ...input.config,
    };
    const validation = validateWidgetConfig(widget.type, merged);
    if (!validation.success || !validation.data) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'INVALID_WIDGET_CONFIG',
        message: validation.error ?? '组件配置不合法',
      });
    }
    const configData = validation.data;
    await this.assertAppVisibleForWidget(actor.id, widget.type, configData);
    return this.prisma.db.$transaction(async (tx) => {
      const updated = await tx.widgetInstance.update({
        where: { id: widgetId },
        data: {
          config: configData as Prisma.InputJsonValue,
          configVersion: definition.configVersion,
          appId:
            widget.type === 'app-link' && typeof configData.appId === 'string'
              ? configData.appId
              : null,
        },
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'widget.update',
          resourceType: 'WIDGET_INSTANCE',
          resourceId: widgetId,
          resourceName: definition.name,
          status: 'SUCCESS',
          description: '修改组件实例配置',
          metadata: { boardId: widget.boardId, boardName: widget.board.name, type: widget.type },
          before: { config: widget.config },
          after: { config: configData },
        },
        tx,
      );
      return this.serializeWidget(updated);
    });
  }

  async deleteWidget(actor: AuthUser, widgetId: string) {
    return this.prisma.db.$transaction(async (tx) => {
      const widget = await tx.widgetInstance.findUnique({
        where: { id: widgetId },
        include: {
          board: { include: { groupAccess: true, layouts: true } },
        },
      });
      if (!widget) {
        throw new NotFoundException({
          statusCode: 404,
          code: 'WIDGET_NOT_FOUND',
          message: '组件实例不存在',
        });
      }
      const access = await this.accessFor(actor.id, widget.board);
      if (!access.canView) throw this.notFound();
      if (!access.canEdit) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: '删除组件需要看板 EDIT 或 MANAGE 权限',
        });
      }
      await tx.widgetInstance.delete({ where: { id: widgetId } });
      for (const layout of widget.board.layouts) {
        const items = Array.isArray(layout.layout) ? layout.layout : [];
        const next = items.filter(
          (item) =>
            typeof item !== 'object' || item === null || (item as { i?: string }).i !== widgetId,
        );
        await tx.boardLayout.update({
          where: { id: layout.id },
          data: { layout: next as Prisma.InputJsonValue },
        });
      }
      const board = await tx.board.update({
        where: { id: widget.boardId },
        data: { revision: { increment: 1 } },
        select: { revision: true },
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'widget.delete',
          resourceType: 'WIDGET_INSTANCE',
          resourceId: widgetId,
          resourceName: widget.type,
          status: 'SUCCESS',
          description: '从看板移除组件实例',
          metadata: { boardId: widget.boardId, boardName: widget.board.name },
          before: { type: widget.type, config: widget.config },
        },
        tx,
      );
      return { success: true, revision: board.revision };
    });
  }
}

@Injectable()
export class WidgetDefinitionsService {
  definitions() {
    return {
      items: WIDGET_DEFINITIONS.map((definition) => ({
        type: definition.type,
        name: definition.name,
        description: definition.description,
        category: definition.category,
        icon: definition.icon,
        configVersion: definition.configVersion,
        defaultSize: definition.defaultSize,
        minSize: definition.minSize,
        defaultConfig: definition.defaultConfig,
        requiredPermissions: definition.requiredPermissions,
        requiresIntegration: definition.requiresIntegration,
      })),
    };
  }
}
