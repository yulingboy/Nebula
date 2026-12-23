import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user';
import { AuthorizationService } from '../../../core/authorization/authorization.service';
import { PrismaService } from '../../../core/database/prisma.service';
import { AuditService } from '../../operations/audit/audit.service';
import type {
  ChangeGroupMembersDto,
  SetGroupMembersDto,
  SetGroupPermissionsDto,
} from './dto/groups.dto';
import {
  assertCanGrant,
  assertKnownPermissions,
  checkAccessVersion,
  groupNotFound,
} from './group.shared';

@Injectable()
export class GroupAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly audit: AuditService,
  ) {}

  async setMembers(actor: AuthUser, id: string, input: SetGroupMembersDto | ChangeGroupMembersDto) {
    return this.prisma.db.$transaction(async (tx) => {
      await this.authorization.lockAccessChanges(tx);
      const group = await tx.group.findUnique({
        where: { id },
        include: { permissions: true, members: { select: { userId: true } } },
      });
      if (!group) throw groupNotFound();
      if (group.systemKey === 'guests') {
        throw new BadRequestException({
          statusCode: 400,
          code: 'GUESTS_VIRTUAL_GROUP',
          message: 'Guests 是匿名虚拟群组，不能分配成员',
        });
      }
      const existingIds = new Set(group.members.map((member) => member.userId));
      checkAccessVersion([...existingIds], input.version);
      const next = new Set('userIds' in input ? input.userIds : existingIds);
      if ('added' in input) {
        const removals = new Set(input.removed);
        if (input.added.some((id) => removals.has(id)))
          throw new BadRequestException('同一成员不能同时添加和移除');
        for (const id of input.added) next.add(id);
        for (const id of removals) next.delete(id);
      }
      const added = [...next].filter((id) => !existingIds.has(id));
      const removed = [...existingIds].filter((id) => !next.has(id));
      if (added.length > 0) {
        const users = await tx.user.findMany({
          where: { id: { in: added } },
          select: { id: true },
        });
        if (users.length !== added.length) {
          throw new BadRequestException({
            statusCode: 400,
            code: 'USER_NOT_FOUND',
            message: '成员列表包含不存在的用户',
          });
        }
      }
      if (added.length > 0) {
        const effective = await this.authorization.getGrantablePermissions(tx, actor.id);
        if (group.permissions.some((item) => !effective.has(item.permission))) {
          throw new ForbiddenException({
            statusCode: 403,
            code: 'PERMISSION_ESCALATION_BLOCKED',
            message: '不能把用户加入权限高于自身的群组',
          });
        }
      }

      if (removed.length > 0) {
        await tx.groupMember.deleteMany({ where: { groupId: id, userId: { in: removed } } });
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
          after: { userIds: [...next] },
        },
        tx,
      );
      return { success: true, added: added.length, removed: removed.length };
    });
  }

  async setPermissions(actor: AuthUser, id: string, input: SetGroupPermissionsDto) {
    const permissions = [...new Set(input.permissions)];
    return this.prisma.db.$transaction(async (tx) => {
      await this.authorization.lockAccessChanges(tx);
      const group = await tx.group.findUnique({
        where: { id },
        include: {
          permissions: { select: { permission: true } },
          members: { select: { userId: true } },
        },
      });
      if (!group) throw groupNotFound();
      if (group.systemKey === 'administrators') {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'ADMINISTRATOR_PERMISSIONS_IMMUTABLE',
          message: 'Administrators 始终拥有全部已定义权限，不能修改',
        });
      }
      checkAccessVersion(
        group.permissions.map((p) => p.permission),
        input.version,
      );
      await assertKnownPermissions(tx, permissions);
      await assertCanGrant(this.authorization, tx, actor.id, permissions);
      const before = group.permissions.map((item) => item.permission);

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
          before: { permissions: [...before].sort() },
          after: { permissions },
        },
        tx,
      );
      return { success: true, permissions };
    });
  }
}
