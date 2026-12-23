import { serializeApp } from './app.serializer';
import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@workspace/database';
import type { AuthUser } from '../../../common/types/auth-user';
import { AuthorizationService } from '../../../core/authorization/authorization.service';
import { PrismaService } from '../../../core/database/prisma.service';
import { AuditService } from '../../operations/audit/audit.service';
import type { CreateAppDto, TransferAppOwnerDto, UpdateAppDto } from './dto/apps.dto';
import { appInclude, appNotFound, appSnapshot, getAppAccess } from './app.shared';
import { requireAppAccess } from './app.policy';

@Injectable()
export class AppsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly audit: AuditService,
  ) {}
  private async assertCategory(categoryId: string | null | undefined, tx = this.prisma.db) {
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

  private async assertIcon(iconId: string | null | undefined, tx = this.prisma.db) {
    if (!iconId) return;
    const asset = await tx.mediaAsset.findUnique({ where: { id: iconId }, select: { id: true } });
    if (!asset) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'ICON_NOT_FOUND',
        message: '所选图标不存在',
      });
    }
  }

  private async assertSlugAvailable(slug: string, excludeId?: string) {
    const existing = await this.prisma.db.app.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (existing && existing.id !== excludeId) {
      throw new ConflictException({
        statusCode: 409,
        code: 'APP_SLUG_TAKEN',
        message: '该英文标识已被使用',
      });
    }
  }

  async create(actor: AuthUser, input: CreateAppDto) {
    await this.assertCategory(input.categoryId);
    if (input.iconId) {
      await this.authorization.assertPermissions(actor.id, ['icon:read']);
      await this.assertIcon(input.iconId);
    }
    const slug = input.slug.trim().toLowerCase();
    await this.assertSlugAvailable(slug);
    return this.prisma.db.$transaction(async (tx) => {
      const app = await tx.app.create({
        data: {
          name: input.name.trim(),
          slug,
          description: input.description?.trim() || null,
          url: input.url,
          icon: input.icon?.trim() || null,
          iconId: input.iconId ?? null,
          ...(input.healthCheckConfig !== undefined
            ? {
                healthCheckConfig:
                  input.healthCheckConfig === null
                    ? Prisma.JsonNull
                    : ({ ...input.healthCheckConfig } as Prisma.InputJsonValue),
              }
            : {}),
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
    if (input.iconId !== undefined) {
      await this.authorization.assertPermissions(actor.id, ['icon:read']);
      await this.assertIcon(input.iconId);
    }
    if (input.slug !== undefined) {
      await this.assertSlugAvailable(input.slug.trim().toLowerCase(), id);
    }
    return this.prisma.db.$transaction(async (tx) => {
      const app = await tx.app.findUnique({
        where: { id },
        include: {
          groupAccess: { select: { groupId: true, level: true } },
        },
      });
      if (!app) throw appNotFound();
      if (input.slug !== undefined && input.slug.trim().toLowerCase() !== app.slug) {
        const pointCount = await tx.appPermissionPoint.count({ where: { appId: id } });
        if (pointCount > 0) {
          throw new ConflictException({
            statusCode: 409,
            code: 'APP_SLUG_IN_USE_BY_PERMISSIONS',
            message: '该应用已配置功能权限点，不能修改英文标识',
          });
        }
      }
      await requireAppAccess(this.authorization, actor.id, app, 'EDIT');
      const updated = await tx.app.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.slug !== undefined ? { slug: input.slug.trim().toLowerCase() } : {}),
          ...(input.description !== undefined
            ? { description: input.description?.trim() || null }
            : {}),
          ...(input.url !== undefined ? { url: input.url } : {}),
          ...(input.icon !== undefined ? { icon: input.icon.trim() || null } : {}),
          ...(input.iconId !== undefined ? { iconId: input.iconId } : {}),
          ...(input.healthCheckConfig !== undefined
            ? {
                healthCheckConfig:
                  input.healthCheckConfig === null
                    ? Prisma.JsonNull
                    : ({ ...input.healthCheckConfig } as Prisma.InputJsonValue),
              }
            : {}),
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

  async transferOwner(actor: AuthUser, id: string, input: TransferAppOwnerDto) {
    return this.prisma.db.$transaction(async (tx) => {
      const [app, owner] = await Promise.all([
        tx.app.findUnique({
          where: { id },
          select: {
            id: true,
            name: true,
            createdById: true,
            createdBy: { select: { name: true } },
          },
        }),
        tx.user.findUnique({
          where: { id: input.ownerId },
          select: { id: true, name: true, disabledAt: true },
        }),
      ]);
      if (!app) throw appNotFound();
      if (!owner) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'USER_NOT_FOUND',
          message: '新所有者不存在',
        });
      }
      if (owner.disabledAt) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'OWNER_DISABLED',
          message: '不能把应用转移给已禁用的用户',
        });
      }
      if (app.createdById === owner.id) {
        return { success: true, ownerId: owner.id };
      }
      await tx.app.update({ where: { id }, data: { createdById: owner.id } });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'app.owner.transfer',
          resourceType: 'APP',
          resourceId: id,
          resourceName: app.name,
          status: 'SUCCESS',
          description: '转移应用所有者',
          before: { ownerId: app.createdById, ownerName: app.createdBy.name },
          after: { ownerId: owner.id, ownerName: owner.name },
        },
        tx,
      );
      return { success: true, ownerId: owner.id };
    });
  }

  async remove(actor: AuthUser, id: string) {
    return this.prisma.db.$transaction(async (tx) => {
      const app = await tx.app.findUnique({
        where: { id },
        include: {
          groupAccess: { select: { groupId: true, level: true } },
        },
      });
      if (!app) throw appNotFound();
      await requireAppAccess(this.authorization, actor.id, app, 'MANAGE');
      await this.authorization.lockAccessChanges(tx);
      const points = await tx.appPermissionPoint.findMany({
        where: { appId: id },
        select: { id: true },
      });
      const pointIds = points.map((point) => point.id);
      if (pointIds.length > 0) {
        const grants = await tx.groupPermission.findMany({
          where: { permission: { in: pointIds } },
          select: {
            group: { select: { members: { select: { userId: true } } } },
          },
        });
        await tx.groupPermission.deleteMany({ where: { permission: { in: pointIds } } });
        await this.authorization.bumpPermissionVersions(
          tx,
          grants.flatMap((grant) => grant.group.members.map((member) => member.userId)),
        );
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
}
