import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { PermissionId } from '@workspace/permissions';
import type { AuthorizationService } from '../../../core/authorization/authorization.service';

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
  actorId: string,
  permissions: readonly PermissionId[],
): Promise<void> {
  const effective = await authorization.getEffectivePermissions(actorId);
  if (permissions.some((permission) => !effective.has(permission))) {
    throw new ForbiddenException({
      statusCode: 403,
      code: 'PERMISSION_ESCALATION_BLOCKED',
      message: '不能授予或配置超出自身有效权限的权限',
    });
  }
}
