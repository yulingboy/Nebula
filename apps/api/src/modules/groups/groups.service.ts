import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ALL_PERMISSION_IDS, isKnownPermission, type PermissionId } from '@workspace/permissions';
import type { AuthUser } from '../../common/types/auth-user';
import { AuthorizationService } from '../../core/authorization/authorization.service';
import { PrismaService } from '../../core/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import type {
  CreateGroupDto,
  SetGroupMembersDto,
  SetGroupPermissionsDto,
  UpdateGroupDto,
} from './dto/groups.dto';

const groupInclude = {
  members: {
    include: { user: { select: { id: true, name: true, email: true, disabledAt: true } } },
    orderBy: { createdAt: 'asc' as const },
  },
  permissions: { select: { permission: true } },
  _count: { select: { boardAccess: true, appAccess: true, integrationAccess: true } },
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
    return group;
  }

  private notFound() {
    return new NotFoundException({
      statusCode: 404,
      code: 'GROUP_NOT_FOUND',
      message: '群组不存在',
    });
  }

  private async assertCanGrant(
    actorId: string,
    permissions: readonly PermissionId[],
  ): Promise<void> {
    const effective = await this.authorization.getEffectivePermissions(actorId);
    if (permissions.some((permission) => !effective.has(permission))) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'PERMISSION_ESCALATION_BLOCKED',
        message: '不能授予或配置超出自身有效权限的权限',
      });
    }
  }

  async create(actor: AuthUser, input: CreateGroupDto) {
    const permissions = [...new Set(input.permissions ?? [])];
    if (permissions.length > 0) {
      await this.assertCanGrant(actor.id, permissions);
    }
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
    const existing = await this.prisma.db.group.findUnique({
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
    await this.prisma.db.$transaction(async (tx) => {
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

  async setMembers(actor: AuthUser, id: string, input: SetGroupMembersDto) {
    const userIds = [...new Set(input.userIds)];
    return this.prisma.db.$transaction(async (tx) => {
      await this.authorization.lockAdministratorProtection(tx);
      const group = await tx.group.findUnique({
        where: { id },
        include: { permissions: true, members: { select: { userId: true } } },
      });
      if (!group) throw this.notFound();
      if (group.systemKey === 'guests') {
        throw new BadRequestException({
          statusCode: 400,
          code: 'GUESTS_VIRTUAL_GROUP',
          message: 'Guests 是匿名虚拟群组，不能分配成员',
        });
      }
      const existingIds = new Set(group.members.map((member) => member.userId));
      const added = userIds.filter((userId) => !existingIds.has(userId));
      const removed = [...existingIds].filter((userId) => !userIds.includes(userId));
      if (userIds.length > 0) {
        const users = await tx.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true },
        });
        if (users.length !== userIds.length) {
          throw new BadRequestException({
            statusCode: 400,
            code: 'USER_NOT_FOUND',
            message: '成员列表包含不存在的用户',
          });
        }
      }
      if (added.length > 0) {
        const effective = await this.authorization.getEffectivePermissions(actor.id);
        if (group.permissions.some((item) => !effective.has(item.permission as PermissionId))) {
          throw new ForbiddenException({
            statusCode: 403,
            code: 'PERMISSION_ESCALATION_BLOCKED',
            message: '不能把用户加入权限高于自身的群组',
          });
        }
      }

      if (removed.length > 0) {
        await tx.groupMember.deleteMany({
          where: { groupId: id, userId: { in: removed } },
        });
      }
      if (added.length > 0) {
        await tx.groupMember.createMany({
          data: added.map((userId) => ({ groupId: id, userId })),
          skipDuplicates: true,
        });
      }
      await this.authorization.bumpPermissionVersions(tx, [...added, ...removed]);
      if (group.systemKey === 'administrators') {
        await this.authorization.assertAdministratorRemains(tx);
      }
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'group.members.update',
          resourceType: 'GROUP',
          resourceId: id,
          resourceName: group.name,
          status: 'SUCCESS',
          description: `更新群组成员（新增 ${added.length}，移除 ${removed.length}）`,
          before: { userIds: [...existingIds] },
          after: { userIds },
        },
        tx,
      );
      return { success: true, added: added.length, removed: removed.length };
    });
  }

  async setPermissions(actor: AuthUser, id: string, input: SetGroupPermissionsDto) {
    const permissions = [...new Set(input.permissions)];
    return this.prisma.db.$transaction(async (tx) => {
      await this.authorization.lockAdministratorProtection(tx);
      const group = await tx.group.findUnique({
        where: { id },
        include: {
          permissions: { select: { permission: true } },
          members: { select: { userId: true } },
        },
      });
      if (!group) throw this.notFound();
      if (group.systemKey === 'administrators') {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'ADMINISTRATOR_PERMISSIONS_IMMUTABLE',
          message: 'Administrators 始终拥有全部已定义权限，不能修改',
        });
      }
      await this.assertCanGrant(actor.id, permissions);
      const before = group.permissions.map((item) => item.permission).filter(isKnownPermission);

      await tx.groupPermission.deleteMany({ where: { groupId: id } });
      if (permissions.length > 0) {
        await tx.groupPermission.createMany({
          data: permissions.map((permission) => ({ groupId: id, permission })),
        });
      }
      await this.authorization.bumpPermissionVersions(
        tx,
        group.members.map((member) => member.userId),
      );
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'group.permissions.update',
          resourceType: 'GROUP',
          resourceId: id,
          resourceName: group.name,
          status: 'SUCCESS',
          description: '更新群组权限',
          before: { permissions: ALL_PERMISSION_IDS.filter((item) => before.includes(item)) },
          after: { permissions },
        },
        tx,
      );
      return { success: true, permissions };
    });
  }
}
