import { SetMetadata } from '@nestjs/common';
import type { PermissionId } from '@workspace/permissions';

export const REQUIRED_PERMISSIONS_KEY = 'workspace:requiredPermissions';

export const RequirePermissions = (...permissions: PermissionId[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);
