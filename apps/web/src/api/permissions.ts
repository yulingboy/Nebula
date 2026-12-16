import { api } from '@workspace/api-client';
import type { PermissionDefinitionDto, UserItem } from '@/lib/types';

export interface PermissionsResponse {
  items: PermissionDefinitionDto[];
  groups: string[];
}

export interface UserPermissionsResponse {
  user: Pick<UserItem, 'id' | 'name' | 'email' | 'disabledAt'>;
  permissions: string[];
  groups: Array<{ id: string; name: string; color?: string | null }>;
}

export function listPermissions(): Promise<PermissionsResponse> {
  return api.get('/permissions');
}

export function getUserPermissions(userId: string): Promise<UserPermissionsResponse> {
  return api.get(`/users/${userId}/permissions`);
}
