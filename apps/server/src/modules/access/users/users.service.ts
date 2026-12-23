import { SettingsService } from '../../operations/settings/settings.service';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@workspace/database';
import { hashPassword } from '@workspace/auth';
import { randomUUID } from 'node:crypto';
import { getPagination } from '../../../common/dto/pagination.dto';
import type { AuthUser } from '../../../common/types/auth-user';
import { PrismaService } from '../../../core/database/prisma.service';
import { AuthorizationService } from '../../../core/authorization/authorization.service';
import { randomDefaultAvatar } from '../../../common/utils/default-avatar';
import { AuditService } from '../../operations/audit/audit.service';
import type { CreateUserDto, UpdateMeDto, UpdateUserDto, UserQueryDto } from './dto/users.dto';

const userSummarySelect = {
  id: true,
  name: true,
  email: true,
  emailVerified: true,
  image: true,
  disabledAt: true,
  createdAt: true,
  updatedAt: true,
  groupMemberships: {
    include: { group: { select: { id: true, name: true, systemKey: true, color: true } } },
  },
  _count: { select: { sessions: true, apps: true } },
} satisfies Prisma.UserSelect;

function serializeUser(user: Prisma.UserGetPayload<{ select: typeof userSummarySelect }>) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    image: user.image,
    disabledAt: user.disabledAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    groups: user.groupMemberships.map((membership) => membership.group),
    counts: {
      sessions: user._count.sessions,
      apps: user._count.apps,
    },
  };
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly audit: AuditService,
    private readonly settings: SettingsService,
  ) {}

  private filters(query: UserQueryDto) {
    const where: Prisma.UserWhereInput = {};
    if (query.status === 'active') where.disabledAt = null;
    if (query.status === 'disabled') where.disabledAt = { not: null };
    if (query.groupId) where.groupMemberships = { some: { groupId: query.groupId } };
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    return where;
  }

  async options(query: UserQueryDto) {
    const where = this.filters(query);
    const [items, total] = await Promise.all([
      this.prisma.db.user.findMany({
        where,
        select: { id: true, name: true, email: true, disabledAt: true },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.db.user.count({ where }),
    ]);
    return { items, pagination: getPagination(query.page, query.pageSize, total) };
  }

  async list(query: UserQueryDto) {
    const where = this.filters(query);
    const [users, total] = await Promise.all([
      this.prisma.db.user.findMany({
        where,
        select: userSummarySelect,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.db.user.count({ where }),
    ]);
    return {
      items: users.map(serializeUser),
      pagination: getPagination(query.page, query.pageSize, total),
    };
  }

  async create(actor: AuthUser, input: CreateUserDto) {
    const email = input.email.trim().toLowerCase();
    const name = input.name.trim();
    const duplicate = await this.prisma.db.user.findUnique({ where: { email } });
    if (duplicate) {
      throw new ConflictException({
        statusCode: 409,
        code: 'USER_EMAIL_TAKEN',
        message: '该邮箱已被使用',
      });
    }
    const minimum = await this.settings.minimumPasswordLength();
    if (Array.from(input.password).length < minimum || input.password.length > 128) {
      throw new BadRequestException(`初始密码长度需为 ${minimum}–128 个字符`);
    }
    const passwordHash = await hashPassword(input.password);
    const userId = randomUUID();

    return this.prisma.db.$transaction(async (tx) => {
      const members = await tx.group.findUnique({ where: { systemKey: 'members' } });
      const user = await tx.user.create({
        data: {
          id: userId,
          name,
          email,
          image: randomDefaultAvatar(),
          emailVerified: true,
          accounts: {
            create: { accountId: userId, providerId: 'credential', password: passwordHash },
          },
          preference: { create: {} },
          ...(members ? { groupMemberships: { create: { groupId: members.id } } } : {}),
        },
        select: { id: true, name: true, email: true },
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'user.create',
          resourceType: 'USER',
          resourceId: user.id,
          resourceName: user.name,
          status: 'SUCCESS',
          description: '创建用户账号',
          after: {
            email: user.email,
            group: members?.name ?? null,
          },
        },
        tx,
      );
      return user;
    });
  }

  async me(user: AuthUser) {
    const context = await this.authorization.getUserContext(user.id);
    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
        createdAt: user.createdAt,
      },
      ...(context.permissions.includes('user:manage')
        ? { minimumPasswordLength: await this.settings.minimumPasswordLength() }
        : {}),
      permissions: context.permissions,
      groups: context.groups,
    };
  }

  async permissionsFor(userId: string) {
    const user = await this.prisma.db.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, disabledAt: true },
    });
    if (!user) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'USER_NOT_FOUND',
        message: '用户不存在',
      });
    }
    const context = await this.authorization.getUserContext(userId);
    return { user, permissions: context.permissions, groups: context.groups };
  }

  async update(actor: AuthUser, targetId: string, input: UpdateUserDto) {
    return this.prisma.db.$transaction(async (tx) => {
      await this.authorization.lockAccessChanges(tx);
      const target = await tx.user.findUnique({
        where: { id: targetId },
        select: {
          ...userSummarySelect,
          groupMemberships: { select: { group: { select: { systemKey: true } } } },
        },
      });
      if (!target) {
        throw new NotFoundException({
          statusCode: 404,
          code: 'USER_NOT_FOUND',
          message: '用户不存在',
        });
      }

      const data: Prisma.UserUpdateInput = {};
      if (input.name !== undefined) data.name = input.name.trim();
      if (input.disabled !== undefined) {
        data.disabledAt = input.disabled ? new Date() : null;
        data.permissionVersion = { increment: 1 };
      }
      await tx.user.update({ where: { id: targetId }, data });

      if (input.disabled === true) {
        // 封禁后立即撤销全部会话，后续新会话也会被 databaseHook 拒绝。
        await tx.session.deleteMany({ where: { userId: targetId } });
      }
      if (input.disabled !== undefined) {
        await this.authorization.assertAdministratorRemains(tx);
      }
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action:
            input.disabled !== undefined
              ? input.disabled
                ? 'user.disable'
                : 'user.enable'
              : 'user.update',
          resourceType: 'USER',
          resourceId: targetId,
          resourceName: target.name,
          status: 'SUCCESS',
          description: input.disabled
            ? '禁用用户并撤销会话'
            : input.disabled === false
              ? '重新启用用户'
              : '修改用户资料',
          before: { name: target.name, disabledAt: target.disabledAt },
          after: {
            name: input.name?.trim() ?? target.name,
            disabledAt:
              input.disabled === true
                ? new Date().toISOString()
                : input.disabled === false
                  ? null
                  : target.disabledAt,
          },
        },
        tx,
      );
      return { id: targetId, success: true };
    });
  }

  async updateMe(actor: AuthUser, input: UpdateMeDto) {
    const image =
      input.image === null ? randomDefaultAvatar() : (input.image ?? actor.image ?? null);
    return this.prisma.db.$transaction(async (tx) => {
      const user = await tx.user.update({ where: { id: actor.id }, data: { image } });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'user.avatar.update',
          resourceType: 'USER',
          resourceId: actor.id,
          resourceName: actor.name,
          status: 'SUCCESS',
          description: '更换用户头像',
          before: { image: actor.image ?? null },
          after: { image: user.image },
        },
        tx,
      );
      return { image: user.image };
    });
  }

  async remove(actor: AuthUser, targetId: string) {
    return this.prisma.db.$transaction(async (tx) => {
      await this.authorization.lockAccessChanges(tx);
      const target = await tx.user.findUnique({
        where: { id: targetId },
        select: {
          id: true,
          name: true,
          email: true,
          _count: { select: { apps: true } },
        },
      });
      if (!target) {
        throw new NotFoundException({
          statusCode: 404,
          code: 'USER_NOT_FOUND',
          message: '用户不存在',
        });
      }
      if (target._count.apps > 0) {
        throw new ConflictException({
          statusCode: 409,
          code: 'USER_HAS_OWNED_RESOURCES',
          message: '该用户仍拥有应用，请先转移归属后再删除',
        });
      }
      await tx.user.delete({ where: { id: targetId } });
      await this.authorization.assertAdministratorRemains(tx);
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'user.delete',
          resourceType: 'USER',
          resourceId: target.id,
          resourceName: target.name,
          status: 'SUCCESS',
          description: '删除用户',
          before: { id: target.id, name: target.name, email: target.email },
        },
        tx,
      );
      return { success: true };
    });
  }
}
