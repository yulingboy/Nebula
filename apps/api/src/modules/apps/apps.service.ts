import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@workspace/database';
import { getPagination } from '../../common/dto/pagination.dto';
import type { AuthUser } from '../../common/types/auth-user';
import { AuthorizationService } from '../../core/authorization/authorization.service';
import { PrismaService } from '../../core/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import type {
  AppQueryDto,
  CreateAppDto,
  CreateCategoryDto,
  SetAppAccessDto,
  UpdateAppDto,
  UpdateCategoryDto,
} from './dto/apps.dto';

const groupSummarySelect = { id: true, name: true, color: true, systemKey: true } as const;

function appSnapshot(app: {
  name: string;
  description: string | null;
  url: string;
  icon: string | null;
  categoryId: string | null;
}) {
  return {
    name: app.name,
    description: app.description,
    url: app.url,
    icon: app.icon,
    categoryId: app.categoryId,
  };
}

@Injectable()
export class AppsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly audit: AuditService,
  ) {}

  private async accessFor(
    userId: string,
    app: {
      id: string;
      createdById: string;
      groupAccess: Array<{ groupId: string; level: 'VIEW' | 'EDIT' | 'MANAGE' }>;
    },
  ) {
    const effective = await this.authorization.getEffectivePermissions(userId);
    const manageAll = effective.has('app:manage-all');
    const groupIds = new Set(await this.authorization.getUserGroupIds(userId));
    const levels = app.groupAccess
      .filter((grant) => groupIds.has(grant.groupId))
      .map((grant) => grant.level);
    if (app.createdById === userId || manageAll) levels.push('MANAGE');
    const level = levels.includes('MANAGE')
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

  private appInclude(userId: string) {
    return {
      category: { select: { id: true, name: true, color: true } },
      groupAccess: {
        include: { group: { select: groupSummarySelect } },
        orderBy: { group: { name: 'asc' as const } },
      },
      favorites: { where: { userId }, select: { userId: true }, take: 1 },
      _count: { select: { widgetInstances: true } },
    };
  }

  private serializeApp(
    app: Prisma.AppGetPayload<{ include: ReturnType<AppsService['appInclude']> }>,
    access: Awaited<ReturnType<AppsService['accessFor']>>,
  ) {
    return {
      id: app.id,
      name: app.name,
      description: app.description,
      url: app.url,
      icon: app.icon,
      categoryId: app.categoryId,
      category: app.category,
      createdById: app.createdById,
      createdAt: app.createdAt,
      updatedAt: app.updatedAt,
      access: app.groupAccess.map((grant) => ({
        groupId: grant.groupId,
        group: grant.group,
        level: grant.level,
      })),
      isFavorite: app.favorites.length > 0,
      widgetUsageCount: app._count.widgetInstances,
      canEdit: access.canEdit,
      canManage: access.canManage,
    };
  }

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
        include: this.appInclude(userId),
        orderBy: { name: 'asc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.db.app.count({ where }),
    ]);
    const items = await Promise.all(
      apps.map(async (app) => this.serializeApp(app, await this.accessFor(userId, app))),
    );
    return { items, pagination: getPagination(query.page, query.pageSize, total) };
  }

  private async findAccessible(userId: string, id: string) {
    const app = await this.prisma.db.app.findUnique({
      where: { id },
      include: this.appInclude(userId),
    });
    if (!app) throw this.notFound();
    const access = await this.accessFor(userId, app);
    if (!access.canView) throw this.notFound();
    return { app, access };
  }

  private notFound() {
    return new NotFoundException({
      statusCode: 404,
      code: 'APP_NOT_FOUND',
      message: '应用不存在或无权访问',
    });
  }

  async findOne(userId: string, id: string) {
    const { app, access } = await this.findAccessible(userId, id);
    return this.serializeApp(app, access);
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
        include: this.appInclude(actor.id),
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
      const access = await this.accessFor(actor.id, app);
      return this.serializeApp(app, access);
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
      if (!app) throw this.notFound();
      const access = await this.accessFor(actor.id, app);
      if (!access.canView) throw this.notFound();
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
        include: this.appInclude(actor.id),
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
      const nextAccess = await this.accessFor(actor.id, updated);
      return this.serializeApp(updated, nextAccess);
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
      if (!app) throw this.notFound();
      const access = await this.accessFor(actor.id, app);
      if (!access.canView) throw this.notFound();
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

  async setAccess(actor: AuthUser, id: string, input: SetAppAccessDto) {
    return this.prisma.db.$transaction(async (tx) => {
      const app = await tx.app.findUnique({
        where: { id },
        include: {
          groupAccess: { include: { group: { select: groupSummarySelect } } },
        },
      });
      if (!app) throw this.notFound();
      const access = await this.accessFor(actor.id, app);
      if (!access.canView) throw this.notFound();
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
