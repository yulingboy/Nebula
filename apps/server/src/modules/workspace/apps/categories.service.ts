import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user';
import { PrismaService } from '../../../core/database/prisma.service';
import { AuditService } from '../../operations/audit/audit.service';
import type { CreateCategoryDto, UpdateCategoryDto } from './dto/apps.dto';

@Injectable()
export class CategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list() {
    const items = await this.prisma.db.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { apps: true } } },
    });
    return {
      items: items.map((category) => ({
        id: category.id,
        name: category.name,
        color: category.color,
        sortOrder: category.sortOrder,
        appCount: category._count.apps,
      })),
    };
  }

  async create(actor: AuthUser, input: CreateCategoryDto) {
    const duplicate = await this.prisma.db.category.findUnique({
      where: { name: input.name.trim() },
    });
    if (duplicate) {
      throw new ConflictException({
        statusCode: 409,
        code: 'CATEGORY_NAME_TAKEN',
        message: '分类名称已存在',
      });
    }
    return this.prisma.db.$transaction(async (tx) => {
      const category = await tx.category.create({
        data: { name: input.name.trim(), color: input.color ?? null },
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'category.create',
          resourceType: 'CATEGORY',
          resourceId: category.id,
          resourceName: category.name,
          status: 'SUCCESS',
          description: '创建应用分类',
          after: { name: category.name, color: category.color },
        },
        tx,
      );
      return category;
    });
  }

  async update(actor: AuthUser, id: string, input: UpdateCategoryDto) {
    const existing = await this.prisma.db.category.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'CATEGORY_NOT_FOUND',
        message: '分类不存在',
      });
    }
    if (input.name !== undefined) {
      const duplicate = await this.prisma.db.category.findFirst({
        where: { name: input.name.trim(), id: { not: id } },
      });
      if (duplicate) {
        throw new ConflictException({
          statusCode: 409,
          code: 'CATEGORY_NAME_TAKEN',
          message: '分类名称已存在',
        });
      }
    }
    return this.prisma.db.$transaction(async (tx) => {
      const category = await tx.category.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.color !== undefined ? { color: input.color } : {}),
        },
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'category.update',
          resourceType: 'CATEGORY',
          resourceId: id,
          resourceName: category.name,
          status: 'SUCCESS',
          description: '修改应用分类',
          before: { name: existing.name, color: existing.color },
          after: { name: category.name, color: category.color },
        },
        tx,
      );
      return category;
    });
  }

  async remove(actor: AuthUser, id: string) {
    const existing = await this.prisma.db.category.findUnique({
      where: { id },
      include: { _count: { select: { apps: true } } },
    });
    if (!existing) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'CATEGORY_NOT_FOUND',
        message: '分类不存在',
      });
    }
    if (existing._count.apps > 0) {
      throw new ConflictException({
        statusCode: 409,
        code: 'CATEGORY_IN_USE',
        message: '分类下仍有应用，请先移出应用',
      });
    }
    return this.prisma.db.$transaction(async (tx) => {
      await tx.category.delete({ where: { id } });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'category.delete',
          resourceType: 'CATEGORY',
          resourceId: id,
          resourceName: existing.name,
          status: 'SUCCESS',
          description: '删除应用分类',
        },
        tx,
      );
      return { success: true };
    });
  }
}
