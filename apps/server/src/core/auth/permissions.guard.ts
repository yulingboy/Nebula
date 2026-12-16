import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ALL_PERMISSION_IDS, isKnownPermission, type PermissionId } from '@workspace/permissions';
import { REQUIRED_PERMISSIONS_KEY } from '../../common/decorators/require-permissions.decorator';
import { AuthorizationService } from '../authorization/authorization.service';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authorization: AuthorizationService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<PermissionId[]>(REQUIRED_PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const request = context.switchToHttp().getRequest<Request>();
    if (!request.user) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'FORBIDDEN',
        message: '缺少已认证的用户上下文',
      });
    }
    if (required.some((permission) => !isKnownPermission(permission))) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'UNKNOWN_PERMISSION',
        message: '请求包含未注册的权限标识',
      });
    }

    const effective = await this.authorization.getEffectivePermissions(request.user.id);
    const missing = required.filter((permission) => !effective.has(permission));
    if (missing.length > 0) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'FORBIDDEN',
        message: `缺少权限：${missing.join(', ')}`,
        missingPermissions: missing,
      });
    }
    request.user.permissions = ALL_PERMISSION_IDS.filter((permission) => effective.has(permission));
    return true;
  }
}
