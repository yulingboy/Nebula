import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user';
import { AuthorizationService } from '../../../core/authorization/authorization.service';
import { PrismaService } from '../../../core/database/prisma.service';
import { AuditService } from '../../operations/audit/audit.service';
import type { CreateGroupDto, UpdateGroupDto } from './dto/groups.dto';
import { accessVersion, assertCanGrant, assertKnownPermissions } from './group.shared';

const groupInclude = {
  members: {
    include: { user: { select: { id: true, name: true, email: true, disabledAt: true } } },
    orderBy: { createdAt: 'asc' as const },
  },
  permissions: { select: { permission: true } },
  _count: { select: { appAccess: true } },
};

@Injectable()
export class GroupsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly audit: AuditService,
  ) {}

  async list() {
    const groups = await this.prisma.db.group.findMany({
      include: groupInclude,
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });
    return {
      items: groups.map((group) => ({
        id: group.id,
        name: group.name,
        systemKey: group.systemKey,
        description: group.description,
        color: group.color,
        type: group.type,
        permissions: group.permissions.map((item) => item.permission),
        members: group.members.map((membership) => membership.user),
        memberVersion: accessVersion(group.members.map((m) => m.userId)),
        permissionVersion: accessVersion(group.permissions.map((p) => p.permission)),
        counts: group._count,
        createdAt: group.createdAt,
        updatedAt: group.updatedAt,
      })),
    };
  }

  async options() {
    const groups = await this.prisma.db.group.findMany({
      select: { id: true, name: true, color: true, systemKey: true },
      orderBy: { name: 'asc' },
    });
    return { items: groups.filter((group) => group.systemKey !== 'guests') };
  }

  async findOne(id: string) {
    const group = await this.prisma.db.group.findUnique({ where: { id }, include: groupInclude });
    if (!group) throw this.notFound();
    return {
      ...group,
      memberVersion: accessVersion(group.members.map((m) => m.userId)),
      permissionVersion: accessVersion(group.permissions.map((p) => p.permission)),
    };
  }

  private notFound() {
    return new NotFoundException({
      statusCode: 404,
      code: 'GROUP_NOT_FOUND',
      message: '群组不存在',
    });
  }

  async create(actor: AuthUser, input: CreateGroupDto) {
    const permissions = [...new Set(input.permissions ?? [])];
    const name = input.name.trim();
    const duplicate = await this.prisma.db.group.findUnique({ where: { name } });
    if (duplicate) {
      throw new ConflictException({
        statusCode: 409,
        code: 'GROUP_NAME_TAKEN',
        message: '群组名称已存在',
      });
    }
    return this.prisma.db.$transaction(async (tx) => {
      if (permissions.length > 0) {
        await this.authorization.lockAccessChanges(tx);
        await assertKnownPermissions(tx, permissions);
        await assertCanGrant(this.authorization, tx, actor.id, permissions);
      }
      const group = await tx.group.create({
        data: {
          name,
          description: input.description?.trim() || null,
          color: input.color ?? null,
          type: 'CUSTOM',
          permissions: { create: permissions.map((permission) => ({ permission })) },
        },
        select: { id: true, name: true, description: true, color: true, type: true },
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'group.create',
          resourceType: 'GROUP',
          resourceId: group.id,
          resourceName: group.name,
          status: 'SUCCESS',
          description: '创建自定义群组',
          after: { name: group.name, permissions },
        },
        tx,
      );
      return group;
    });
  }

  async update(actor: AuthUser, id: string, input: UpdateGroupDto) {
    const existing = await this.prisma.db.group.findUnique({ where: { id } });
    if (!existing) throw this.notFound();
    if (
      existing.type === 'SYSTEM' &&
      input.name !== undefined &&
      input.name.trim() !== existing.name
    ) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'SYSTEM_GROUP_NAME_IMMUTABLE',
        message: '系统群组名称不可修改',
      });
    }
    if (input.name) {
      const duplicate = await this.prisma.db.group.findFirst({
        where: { name: input.name.trim(), id: { not: id } },
      });
      if (duplicate) {
        throw new ConflictException({
          statusCode: 409,
          code: 'GROUP_NAME_TAKEN',
          message: '群组名称已存在',
        });
      }
    }
    return this.prisma.db.$transaction(async (tx) => {
      const group = await tx.group.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.description !== undefined
            ? { description: input.description.trim() || null }
            : {}),
          ...(input.color !== undefined ? { color: input.color } : {}),
        },
        select: { id: true, name: true, description: true, color: true, type: true },
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'group.update',
          resourceType: 'GROUP',
          resourceId: id,
          resourceName: group.name,
          status: 'SUCCESS',
          description: '修改群组信息',
          before: {
            name: existing.name,
            description: existing.description,
            color: existing.color,
          },
          after: { name: group.name, description: group.description, color: group.color },
        },
        tx,
      );
      return group;
    });
  }

  async remove(actor: AuthUser, id: string) {
    await this.prisma.db.$transaction(async (tx) => {
      await this.authorization.lockAccessChanges(tx);
      const existing = await tx.group.findUnique({
        where: { id },
        include: { members: { select: { userId: true } } },
      });
      if (!existing) throw this.notFound();
      if (existing.type === 'SYSTEM') {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'SYSTEM_GROUP_PROTECTED',
          message: '内置系统群组不可删除',
        });
      }
      await this.authorization.bumpPermissionVersions(
        tx,
        existing.members.map((member) => member.userId),
      );
      await tx.group.delete({ where: { id } });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'group.delete',
          resourceType: 'GROUP',
          resourceId: id,
          resourceName: existing.name,
          status: 'SUCCESS',
          description: '删除自定义群组',
          before: { name: existing.name, description: existing.description },
        },
        tx,
      );
    });
    return { success: true };
  }
}
