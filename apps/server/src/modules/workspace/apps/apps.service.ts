import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Prisma } from '@workspace/database';
import { getPagination } from '../../../common/dto/pagination.dto';
import type { AuthUser } from '../../../common/types/auth-user';
import { AuthorizationService } from '../../../core/authorization/authorization.service';
import { PrismaService } from '../../../core/database/prisma.service';
import { AuditService } from '../../operations/audit/audit.service';
import type { AppQueryDto, CreateAppDto, UpdateAppDto } from './dto/apps.dto';
import { appInclude, appNotFound, appSnapshot, getAppAccess, serializeApp } from './app.shared';

@Injectable()
export class AppsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly audit: AuditService,
  ) {}

  async list(userId: string, query: AppQueryDto) {
    const effective = await this.authorization.getEffectivePermissions(userId);
    const manageAll = effective.has('app:manage-all');
    const groupIds = await this.authorization.getUserGroupIds(userId);
    const where: Prisma.AppWhereInput = {};
    if (!manageAll) {
      where.OR = [
        { createdById: userId },
        { groupAccess: { some: { groupId: { in: groupIds } } } },
      ];
    }
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.search) {
      where.AND = [
        {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
            { url: { contains: query.search, mode: 'insensitive' } },
          ],
        },
      ];
    }
    if (query.favorite === true) where.favorites = { some: { userId } };
    if (query.favorite === false) where.favorites = { none: { userId } };

    const [apps, total] = await Promise.all([
      this.prisma.db.app.findMany({
        where,
        include: appInclude(userId),
        orderBy: { name: 'asc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.db.app.count({ where }),
    ]);
    const items = await Promise.all(
      apps.map(async (app) =>
        serializeApp(app, await getAppAccess(this.authorization, userId, app)),
      ),
    );
    return { items, pagination: getPagination(query.page, query.pageSize, total) };
  }

  private async findAccessible(userId: string, id: string) {
    const app = await this.prisma.db.app.findUnique({
      where: { id },
      include: appInclude(userId),
    });
    if (!app) throw appNotFound();
    const access = await getAppAccess(this.authorization, userId, app);
    if (!access.canView) throw appNotFound();
    return { app, access };
  }

  async findOne(userId: string, id: string) {
    const { app, access } = await this.findAccessible(userId, id);
    return serializeApp(app, access);
  }

  private async assertCategory(categoryId: string | undefined, tx = this.prisma.db) {
    if (!categoryId) return;
    const category = await tx.category.findUnique({ where: { id: categoryId } });
    if (!category) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'CATEGORY_NOT_FOUND',
        message: '所选分类不存在',
      });
    }
  }

  async create(actor: AuthUser, input: CreateAppDto) {
    await this.assertCategory(input.categoryId);
    return this.prisma.db.$transaction(async (tx) => {
      const app = await tx.app.create({
        data: {
          name: input.name.trim(),
          description: input.description?.trim() || null,
          url: input.url,
          icon: input.icon?.trim() || null,
          categoryId: input.categoryId ?? null,
          createdById: actor.id,
        },
        include: appInclude(actor.id),
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'app.create',
          resourceType: 'APP',
          resourceId: app.id,
          resourceName: app.name,
          status: 'SUCCESS',
          description: '创建应用入口',
          after: appSnapshot(app),
        },
        tx,
      );
      const access = await getAppAccess(this.authorization, actor.id, app);
      return serializeApp(app, access);
    });
  }

  async update(actor: AuthUser, id: string, input: UpdateAppDto) {
    if (input.categoryId) await this.assertCategory(input.categoryId);
    return this.prisma.db.$transaction(async (tx) => {
      const app = await tx.app.findUnique({
        where: { id },
        include: {
          groupAccess: { select: { groupId: true, level: true } },
        },
      });
      if (!app) throw appNotFound();
      const access = await getAppAccess(this.authorization, actor.id, app);
      if (!access.canView) throw appNotFound();
      if (!access.canEdit) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: '需要 EDIT 或 MANAGE 资源权限',
        });
      }
      const updated = await tx.app.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.description !== undefined
            ? { description: input.description.trim() || null }
            : {}),
          ...(input.url !== undefined ? { url: input.url } : {}),
          ...(input.icon !== undefined ? { icon: input.icon.trim() || null } : {}),
          ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        },
        include: appInclude(actor.id),
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'app.update',
          resourceType: 'APP',
          resourceId: id,
          resourceName: updated.name,
          status: 'SUCCESS',
          description: '修改应用入口',
          before: appSnapshot(app),
          after: appSnapshot(updated),
        },
        tx,
      );
      const nextAccess = await getAppAccess(this.authorization, actor.id, updated);
      return serializeApp(updated, nextAccess);
    });
  }

  async remove(actor: AuthUser, id: string) {
    return this.prisma.db.$transaction(async (tx) => {
      const app = await tx.app.findUnique({
        where: { id },
        include: {
          groupAccess: { select: { groupId: true, level: true } },
          _count: { select: { widgetInstances: true } },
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
      if (app._count.widgetInstances > 0) {
        throw new ConflictException({
          statusCode: 409,
          code: 'APP_IN_USE',
          message: `仍有 ${app._count.widgetInstances} 个组件引用该应用，请先移除引用`,
        });
      }
      await tx.app.delete({ where: { id } });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'app.delete',
          resourceType: 'APP',
          resourceId: id,
          resourceName: app.name,
          status: 'SUCCESS',
          description: '删除应用入口',
          before: appSnapshot(app),
        },
        tx,
      );
      return { success: true };
    });
  }

  async setFavorite(userId: string, appId: string, favorite: boolean) {
    const { app } = await this.findAccessible(userId, appId);
    if (favorite) {
      await this.prisma.db.appFavorite.upsert({
        where: { userId_appId: { userId, appId } },
        update: {},
        create: { userId, appId },
      });
    } else {
      await this.prisma.db.appFavorite.deleteMany({ where: { userId, appId } });
    }
    return { appId: app.id, favorite };
  }
}
