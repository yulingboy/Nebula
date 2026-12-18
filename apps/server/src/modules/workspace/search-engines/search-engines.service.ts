import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user';
import { PrismaService } from '../../../core/database/prisma.service';
import { AuditService } from '../../operations/audit/audit.service';
import type { CreateSearchEngineDto, UpdateSearchEngineDto } from './dto/search-engine.dto';

@Injectable()
export class SearchEnginesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list() {
    const items = await this.prisma.db.searchEngine.findMany({
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
    return { items };
  }

  async create(actor: AuthUser, input: CreateSearchEngineDto) {
    return this.prisma.db.$transaction(async (tx) => {
      const existingCount = await tx.searchEngine.count();
      const isDefault = input.isDefault ?? existingCount === 0;
      if (isDefault) {
        await tx.searchEngine.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
      }
      const created = await tx.searchEngine.create({
        data: {
          name: input.name.trim(),
          urlTemplate: input.urlTemplate.trim(),
          icon: input.icon?.trim() || null,
          isDefault,
        },
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'search-engine.create',
          resourceType: 'SEARCH_ENGINE',
          resourceId: created.id,
          resourceName: created.name,
          status: 'SUCCESS',
          description: '新增搜索引擎',
          after: {
            name: created.name,
            urlTemplate: created.urlTemplate,
            isDefault: created.isDefault,
          },
        },
        tx,
      );
      return created;
    });
  }

  async update(actor: AuthUser, id: string, input: UpdateSearchEngineDto) {
    return this.prisma.db.$transaction(async (tx) => {
      const existing = await tx.searchEngine.findUnique({ where: { id } });
      if (!existing) throw this.notFound();
      if (input.isDefault === true) {
        await tx.searchEngine.updateMany({
          where: { id: { not: id }, isDefault: true },
          data: { isDefault: false },
        });
      }
      const updated = await tx.searchEngine.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.urlTemplate !== undefined ? { urlTemplate: input.urlTemplate.trim() } : {}),
          ...(input.icon !== undefined ? { icon: input.icon?.trim() || null } : {}),
          ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
        },
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'search-engine.update',
          resourceType: 'SEARCH_ENGINE',
          resourceId: id,
          resourceName: updated.name,
          status: 'SUCCESS',
          description: '修改搜索引擎',
          before: {
            name: existing.name,
            urlTemplate: existing.urlTemplate,
            isDefault: existing.isDefault,
          },
          after: {
            name: updated.name,
            urlTemplate: updated.urlTemplate,
            isDefault: updated.isDefault,
          },
        },
        tx,
      );
      return updated;
    });
  }

  async remove(actor: AuthUser, id: string) {
    return this.prisma.db.$transaction(async (tx) => {
      const existing = await tx.searchEngine.findUnique({ where: { id } });
      if (!existing) throw this.notFound();
      await tx.searchEngine.delete({ where: { id } });
      if (existing.isDefault) {
        const next = await tx.searchEngine.findFirst({ orderBy: { createdAt: 'asc' } });
        if (next) {
          await tx.searchEngine.update({ where: { id: next.id }, data: { isDefault: true } });
        }
      }
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'search-engine.delete',
          resourceType: 'SEARCH_ENGINE',
          resourceId: id,
          resourceName: existing.name,
          status: 'SUCCESS',
          description: '删除搜索引擎',
          before: {
            name: existing.name,
            urlTemplate: existing.urlTemplate,
            isDefault: existing.isDefault,
          },
        },
        tx,
      );
      return { success: true };
    });
  }

  private notFound() {
    return new NotFoundException({
      statusCode: 404,
      code: 'SEARCH_ENGINE_NOT_FOUND',
      message: '搜索引擎不存在',
    });
  }
}
