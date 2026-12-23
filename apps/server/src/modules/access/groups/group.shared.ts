import { createHash } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { isKnownPermission } from '@workspace/permissions';
import type { AuthorizationService } from '../../../core/authorization/authorization.service';
import type { Prisma } from '@workspace/database';

export function groupNotFound(): NotFoundException {
  return new NotFoundException({
    statusCode: 404,
    code: 'GROUP_NOT_FOUND',
    message: '群组不存在',
  });
}

/** 防权限提升：操作者只能授予不超过自身有效权限的权限集合。 */
export async function assertCanGrant(
  authorization: AuthorizationService,
  tx: Prisma.TransactionClient,
  actorId: string,
  permissions: readonly string[],
): Promise<void> {
  const effective = await authorization.getGrantablePermissions(tx, actorId);
  if (permissions.some((permission) => !effective.has(permission))) {
    throw new ForbiddenException({
      statusCode: 403,
      code: 'PERMISSION_ESCALATION_BLOCKED',
      message: '不能授予或配置超出自身有效权限的权限',
    });
  }
}

/** 群组只能配置已注册的系统权限或应用功能权限点。 */
export async function assertKnownPermissions(
  tx: Prisma.TransactionClient,
  permissions: readonly string[],
): Promise<void> {
  const customIds = permissions.filter((permission) => !isKnownPermission(permission));
  if (customIds.length === 0) return;
  const existing = await tx.appPermissionPoint.findMany({
    where: { id: { in: [...new Set(customIds)] } },
    select: { id: true },
  });
  const known = new Set(existing.map((point) => point.id));
  const missing = [...new Set(customIds)].filter((id) => !known.has(id));
  if (missing.length > 0) {
    throw new BadRequestException({
      statusCode: 400,
      code: 'UNKNOWN_PERMISSION',
      message: `包含不存在的权限标识：${missing.join('、')}`,
      missingPermissions: missing,
    });
  }
}

export function accessVersion(ids: string[]) {
  return createHash('sha256')
    .update(JSON.stringify([...ids].sort()))
    .digest('hex');
}

export function checkAccessVersion(ids: string[], version: string) {
  if (accessVersion(ids) !== version) {
    throw new ConflictException({
      statusCode: 409,
      code: 'GROUP_ACCESS_CHANGED',
      message: '该项已被其他人修改，草稿已保留。请核对最新数据后重新提交。',
    });
  }
}
