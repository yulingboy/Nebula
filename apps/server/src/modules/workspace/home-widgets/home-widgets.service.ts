import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@workspace/database';
import type { AuthUser } from '../../../common/types/auth-user';
import { PrismaService } from '../../../core/database/prisma.service';
import { AuditService } from '../../operations/audit/audit.service';
import type { CreateHomeWidgetDto, UpdateHomeWidgetDto } from './dto/home-widget.dto';

@Injectable()
export class HomeWidgetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list() {
    const items = await this.prisma.db.homeWidget.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return { items };
  }

  async create(actor: AuthUser, input: CreateHomeWidgetDto) {
    const last = await this.prisma.db.homeWidget.aggregate({ _max: { sortOrder: true } });
    const widget = await this.prisma.db.$transaction(async (tx) => {
      const created = await tx.homeWidget.create({
        data: {
          type: input.type,
          title: input.title?.trim() || null,
          config: (input.config ?? {}) as Prisma.InputJsonValue,
          enabled: input.enabled ?? true,
          sortOrder: input.sortOrder ?? (last._max.sortOrder ?? -1) + 1,
        },
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'widget.create',
          resourceType: 'HOME_WIDGET',
          resourceId: created.id,
          resourceName: created.title ?? created.type,
          status: 'SUCCESS',
          description: '添加首页小组件',
          after: { type: created.type, title: created.title, enabled: created.enabled },
        },
        tx,
      );
      return created;
    });
    return widget;
  }

  async update(actor: AuthUser, id: string, input: UpdateHomeWidgetDto) {
    const existing = await this.prisma.db.homeWidget.findUnique({ where: { id } });
    if (!existing) throw this.notFound();
    const data = {
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.title !== undefined ? { title: input.title.trim() || null } : {}),
      ...(input.config !== undefined ? { config: input.config as Prisma.InputJsonValue } : {}),
      ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
    };
    return this.prisma.db.$transaction(async (tx) => {
      const updated = await tx.homeWidget.update({ where: { id }, data });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'widget.update',
          resourceType: 'HOME_WIDGET',
          resourceId: id,
          resourceName: updated.title ?? updated.type,
          status: 'SUCCESS',
          description: '修改首页小组件',
          before: { type: existing.type, title: existing.title, enabled: existing.enabled },
          after: { type: updated.type, title: updated.title, enabled: updated.enabled },
        },
        tx,
      );
      return updated;
    });
  }

  async remove(actor: AuthUser, id: string) {
    const existing = await this.prisma.db.homeWidget.findUnique({ where: { id } });
    if (!existing) throw this.notFound();
    await this.prisma.db.$transaction(async (tx) => {
      await tx.homeWidget.delete({ where: { id } });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'widget.delete',
          resourceType: 'HOME_WIDGET',
          resourceId: id,
          resourceName: existing.title ?? existing.type,
          status: 'SUCCESS',
          description: '删除首页小组件',
          before: { type: existing.type, title: existing.title, enabled: existing.enabled },
        },
        tx,
      );
    });
    return { success: true };
  }

  private notFound() {
    return new NotFoundException({
      statusCode: 404,
      code: 'HOME_WIDGET_NOT_FOUND',
      message: '首页小组件不存在',
    });
  }
}
