import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@workspace/database';
import { getWidgetDefinition, validateWidgetConfig } from '@workspace/widgets';
import type { AuthUser } from '../../../common/types/auth-user';
import { AuthorizationService } from '../../../core/authorization/authorization.service';
import { PrismaService } from '../../../core/database/prisma.service';
import { AuditService } from '../../operations/audit/audit.service';
import { boardNotFound, getBoardAccess, serializeWidget } from './board.shared';
import type { CreateWidgetDto, UpdateWidgetDto } from './dto/boards.dto';

@Injectable()
export class BoardWidgetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly audit: AuditService,
  ) {}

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
      if (!board) throw boardNotFound();
      const access = await getBoardAccess(this.authorization, actor.id, board);
      if (!access.canView) throw boardNotFound();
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
      return { widget: serializeWidget(widget), revision: updatedBoard.revision };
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
    const access = await getBoardAccess(this.authorization, userId, widget.board);
    if (!access.canView) throw boardNotFound();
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
      return serializeWidget(updated);
    });
  }

  async deleteWidget(actor: AuthUser, widgetId: string) {
    return this.prisma.db.$transaction(async (tx) => {
      const widget = await tx.widgetInstance.findUnique({
        where: { id: widgetId },
        include: { board: { include: { groupAccess: true, layouts: true } } },
      });
      if (!widget) {
        throw new NotFoundException({
          statusCode: 404,
          code: 'WIDGET_NOT_FOUND',
          message: '组件实例不存在',
        });
      }
      const access = await getBoardAccess(this.authorization, actor.id, widget.board);
      if (!access.canView) throw boardNotFound();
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
