import { ForbiddenException } from '@nestjs/common';
import type { AuthorizationService } from '../../../core/authorization/authorization.service';
import { appNotFound, getAppAccess, type AccessTarget } from './app.shared';

export async function requireAppAccess(
  authorization: AuthorizationService,
  userId: string,
  app: AccessTarget,
  level: 'EDIT' | 'MANAGE',
) {
  const access = await getAppAccess(authorization, userId, app);
  if (!access.canView) throw appNotFound();
  if (level === 'EDIT' ? access.canEdit : access.canManage) return;
  throw new ForbiddenException({
    statusCode: 403,
    code: 'FORBIDDEN',
    message: level === 'EDIT' ? '需要 EDIT 或 MANAGE 资源权限' : '需要 MANAGE 资源权限',
  });
}
