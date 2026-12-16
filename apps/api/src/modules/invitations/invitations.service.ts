import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@workspace/database';
import { hashPassword } from '@workspace/auth';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { getPagination } from '../../common/dto/pagination.dto';
import type { AuthUser } from '../../common/types/auth-user';
import { AuthorizationService } from '../../core/authorization/authorization.service';
import { PrismaService } from '../../core/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import type {
  AcceptInvitationDto,
  CreateInvitationDto,
  InvitationQueryDto,
} from './dto/invitations.dto';

function hashInvitationToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class InvitationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly authorization: AuthorizationService,
    private readonly audit: AuditService,
  ) {}

  private async resolveGroups(actorId: string, requested: string[] | undefined, explicit: boolean) {
    let groupIds = [...new Set(requested ?? [])];
    if (groupIds.length === 0) {
      const members = await this.prisma.db.group.findUnique({ where: { systemKey: 'members' } });
      if (!members) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'DEFAULT_GROUP_MISSING',
          message: '默认 Members 群组尚未初始化',
        });
      }
      groupIds = [members.id];
    } else if (
      explicit &&
      !(await this.authorization.hasPermission(actorId, 'group:assign-members'))
    ) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'FORBIDDEN',
        message: '缺少权限：group:assign-members',
      });
    }

    const groups = await this.prisma.db.group.findMany({
      where: { id: { in: groupIds } },
      include: { permissions: { select: { permission: true } } },
    });
    if (groups.length !== groupIds.length) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'GROUP_NOT_FOUND',
        message: '邀请引用了不存在的群组',
      });
    }
    if (groups.some((group) => group.systemKey === 'guests')) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'GUESTS_NOT_ASSIGNABLE',
        message: 'Guests 是匿名虚拟群组，不能作为邀请目标群组',
      });
    }

    // 防权限提升：操作者只能把不超过自身有效权限的群组授予他人。
    const actorPermissions = await this.authorization.getEffectivePermissions(actorId);
    const unmanageable = groups.find((group) =>
      group.permissions.some((item) => !actorPermissions.has(item.permission as never)),
    );
    if (unmanageable) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'PERMISSION_ESCALATION_BLOCKED',
        message: `不能邀请用户加入权限高于自身的群组：${unmanageable.name}`,
      });
    }
    return groupIds;
  }

  async create(actor: AuthUser, input: CreateInvitationDto) {
    const email = input.email.trim().toLowerCase();
    const existing = await this.prisma.db.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException({
        statusCode: 409,
        code: 'EMAIL_ALREADY_REGISTERED',
        message: '该邮箱已注册',
      });
    }
    const groupIds = await this.resolveGroups(
      actor.id,
      input.groupIds,
      Boolean(input.groupIds?.length),
    );
    const token = randomBytes(32).toString('base64url');
    const expiresInHours = input.expiresInHours ?? 48;
    const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);

    const invitation = await this.prisma.db.$transaction(async (tx) => {
      const created = await tx.invitation.create({
        data: {
          email,
          name: input.name?.trim() || null,
          tokenHash: hashInvitationToken(token),
          groupIds,
          expiresAt,
          createdById: actor.id,
        },
        select: { id: true, email: true, name: true, expiresAt: true, createdAt: true },
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'invitation.create',
          resourceType: 'INVITATION',
          resourceId: created.id,
          resourceName: email,
          status: 'SUCCESS',
          description: '创建用户邀请',
          after: { email, name: input.name ?? null, groupIds, expiresAt: expiresAt.toISOString() },
        },
        tx,
      );
      return created;
    });
    const appUrl = this.config.getOrThrow<string>('APP_URL').replace(/\/$/, '');
    return { ...invitation, inviteUrl: `${appUrl}/invite/${token}` };
  }

  async list(query: InvitationQueryDto) {
    const where: Prisma.InvitationWhereInput = query.search
      ? { email: { contains: query.search, mode: 'insensitive' } }
      : {};
    const [items, total] = await Promise.all([
      this.prisma.db.invitation.findMany({
        where,
        select: {
          id: true,
          email: true,
          name: true,
          groupIds: true,
          expiresAt: true,
          usedAt: true,
          createdAt: true,
          createdBy: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.db.invitation.count({ where }),
    ]);
    return { items, pagination: getPagination(query.page, query.pageSize, total) };
  }

  async revoke(actor: AuthUser, id: string) {
    const invitation = await this.prisma.db.invitation.findUnique({ where: { id } });
    if (!invitation) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'INVITATION_NOT_FOUND',
        message: '邀请不存在',
      });
    }
    if (invitation.usedAt) {
      throw new ConflictException({
        statusCode: 409,
        code: 'INVITATION_ALREADY_USED',
        message: '邀请已被使用，无法撤销',
      });
    }
    await this.prisma.db.$transaction(async (tx) => {
      await tx.invitation.delete({ where: { id } });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'invitation.revoke',
          resourceType: 'INVITATION',
          resourceId: id,
          resourceName: invitation.email,
          status: 'SUCCESS',
          description: '撤销用户邀请',
        },
        tx,
      );
    });
    return { success: true };
  }

  async accept(input: AcceptInvitationDto) {
    const tokenHash = hashInvitationToken(input.token);
    const passwordHash = await hashPassword(input.password);

    return this.prisma.db.$transaction(async (tx) => {
      const now = new Date();
      const invitation = await tx.invitation.findUnique({ where: { tokenHash } });
      if (!invitation || invitation.usedAt || invitation.expiresAt <= now) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'INVITATION_INVALID',
          message: '邀请无效、已使用或已过期',
        });
      }
      // 原子认领邀请，避免一次性令牌被并发使用。
      const claimed = await tx.invitation.updateMany({
        where: { id: invitation.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'INVITATION_INVALID',
          message: '邀请无效、已使用或已过期',
        });
      }
      const existing = await tx.user.findUnique({ where: { email: invitation.email } });
      if (existing) {
        throw new ConflictException({
          statusCode: 409,
          code: 'EMAIL_ALREADY_REGISTERED',
          message: '该邮箱已注册',
        });
      }
      let groups = await tx.group.findMany({
        where: { id: { in: invitation.groupIds }, systemKey: { not: 'guests' } },
        select: { id: true },
      });
      if (groups.length === 0) {
        const members = await tx.group.findUnique({
          where: { systemKey: 'members' },
          select: { id: true },
        });
        groups = members ? [members] : [];
      }
      const userId = randomUUID();
      await tx.user.create({
        data: {
          id: userId,
          name: input.name.trim(),
          email: invitation.email,
          emailVerified: true,
          accounts: {
            create: {
              accountId: userId,
              providerId: 'credential',
              password: passwordHash,
            },
          },
          preference: { create: {} },
          groupMemberships: { create: groups.map((group) => ({ groupId: group.id })) },
        },
      });
      await this.audit.record(
        {
          actorId: userId,
          actorName: input.name.trim(),
          action: 'invitation.accept',
          resourceType: 'INVITATION',
          resourceId: invitation.id,
          resourceName: invitation.email,
          status: 'SUCCESS',
          description: '用户接受邀请并创建账号',
          after: { userId, email: invitation.email, groupIds: groups.map((group) => group.id) },
        },
        tx,
      );
      return { userId, email: invitation.email };
    });
  }
}
