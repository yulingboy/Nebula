import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PERMISSION_DEFINITIONS, PERMISSION_GROUPS } from '@workspace/permissions';
import { FRAMEWORK_APP_KEY } from '@workspace/contracts';
import type { AuthUser } from '../../../common/types/auth-user';
import { AuthorizationService } from '../../../core/authorization/authorization.service';
import { PrismaService } from '../../../core/database/prisma.service';
import type { Prisma } from '@workspace/database';
import { AuditService } from '../../operations/audit/audit.service';
import type {
  CreateAppPermissionPointDto,
  UpdateAppPermissionPointDto,
} from './dto/app-permission-point.dto';

const pointInclude = {
  app: { select: { id: true, name: true, slug: true } },
} as const;

@Injectable()
export class PermissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly audit: AuditService,
  ) {}

  async list() {
    const points = await this.prisma.db.appPermissionPoint.findMany({
      include: pointInclude,
    });
    points.sort(
      (a, b) =>
        (a.app?.name ?? '框架').localeCompare(b.app?.name ?? '框架', 'zh-CN') ||
        a.module.localeCompare(b.module) ||
        a.permission.localeCompare(b.permission),
    );
    const appPoints = points.map((point) => ({
      id: point.id,
      name: point.name,
      description: point.description || '',
      group: `应用功能 · ${point.app?.name ?? '框架'} / ${point.module}`,
      source: 'APP' as const,
      appId: point.appId ?? FRAMEWORK_APP_KEY,
      appName: point.app?.name ?? '框架',
      appSlug: point.app?.slug ?? 'framework',
      module: point.module,
      permission: point.permission,
    }));
    return {
      items: [
        ...PERMISSION_DEFINITIONS.map((item) => ({ ...item, source: 'SYSTEM' as const })),
        ...appPoints,
      ],
      groups: PERMISSION_GROUPS,
    };
  }

  private async findPoint(id: string) {
    const point = await this.prisma.db.appPermissionPoint.findUnique({
      where: { id },
      include: pointInclude,
    });
    if (!point) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'APP_PERMISSION_POINT_NOT_FOUND',
        message: '应用功能权限点不存在',
      });
    }
    return point;
  }

  private serialize(point: Prisma.AppPermissionPointGetPayload<{ include: typeof pointInclude }>) {
    return {
      id: point.id,
      appId: point.appId ?? FRAMEWORK_APP_KEY,
      appName: point.app?.name ?? '框架',
      appSlug: point.app?.slug ?? 'framework',
      module: point.module,
      permission: point.permission,
      name: point.name,
      description: point.description,
    };
  }

  async create(actor: AuthUser, input: CreateAppPermissionPointDto) {
    const isFramework = input.appId === FRAMEWORK_APP_KEY;
    const app = isFramework
      ? { id: null, name: '框架', slug: 'framework' }
      : await this.prisma.db.app.findUnique({
          where: { id: input.appId },
          select: { id: true, name: true, slug: true },
        });
    if (!app) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'APP_NOT_FOUND',
        message: '所选应用不存在',
      });
    }
    const moduleName = input.module.trim().toLowerCase();
    const permission = input.permission.trim().toLowerCase();
    const id = `${app.slug}:${moduleName}:${permission}`;
    const duplicate = await this.prisma.db.appPermissionPoint.findUnique({ where: { id } });
    if (duplicate) {
      throw new ConflictException({
        statusCode: 409,
        code: 'APP_PERMISSION_POINT_TAKEN',
        message: `权限点已存在：${id}`,
      });
    }

    return this.prisma.db.$transaction(async (tx) => {
      await this.authorization.lockAccessChanges(tx);
      const point = await tx.appPermissionPoint.create({
        data: {
          id,
          appId: app.id,
          module: moduleName,
          permission,
          name: input.name.trim(),
          description: input.description?.trim() || null,
        },
        include: pointInclude,
      });
      const administrators = await tx.group.findUnique({
        where: { systemKey: 'administrators' },
        select: { id: true, members: { select: { userId: true } } },
      });
      if (administrators) {
        await tx.groupPermission.createMany({
          data: [{ groupId: administrators.id, permission: id }],
          skipDuplicates: true,
        });
        await this.authorization.bumpPermissionVersions(
          tx,
          administrators.members.map((member) => member.userId),
        );
      }
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'permission.point.create',
          resourceType: 'APP_PERMISSION_POINT',
          resourceId: id,
          resourceName: input.name.trim(),
          status: 'SUCCESS',
          description: `为应用 ${app.name} 新增功能权限点`,
          after: {
            id,
            appId: app.id,
            module: moduleName,
            permission,
            name: input.name.trim(),
            description: input.description?.trim() || null,
          },
        },
        tx,
      );
      return this.serialize(point);
    });
  }

  async update(actor: AuthUser, id: string, input: UpdateAppPermissionPointDto) {
    const existing = await this.findPoint(id);
    return this.prisma.db.$transaction(async (tx) => {
      const point = await tx.appPermissionPoint.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.description !== undefined
            ? { description: input.description?.trim() || null }
            : {}),
        },
        include: pointInclude,
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'permission.point.update',
          resourceType: 'APP_PERMISSION_POINT',
          resourceId: id,
          resourceName: point.name,
          status: 'SUCCESS',
          description: '修改应用功能权限点',
          before: { name: existing.name, description: existing.description },
          after: { name: point.name, description: point.description },
        },
        tx,
      );
      return this.serialize(point);
    });
  }

  async remove(actor: AuthUser, id: string) {
    const existing = await this.findPoint(id);
    return this.prisma.db.$transaction(async (tx) => {
      await this.authorization.lockAccessChanges(tx);
      const grants = await tx.groupPermission.findMany({
        where: { permission: id },
        select: { groupId: true, group: { select: { members: { select: { userId: true } } } } },
      });
      await tx.groupPermission.deleteMany({ where: { permission: id } });
      await tx.appPermissionPoint.delete({ where: { id } });
      await this.authorization.bumpPermissionVersions(
        tx,
        grants.flatMap((grant) => grant.group.members.map((member) => member.userId)),
      );
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'permission.point.delete',
          resourceType: 'APP_PERMISSION_POINT',
          resourceId: id,
          resourceName: existing.name,
          status: 'SUCCESS',
          description: '删除应用功能权限点',
          before: {
            id: existing.id,
            appId: existing.appId,
            module: existing.module,
            permission: existing.permission,
            name: existing.name,
            description: existing.description,
          },
        },
        tx,
      );
      return { success: true };
    });
  }
}
