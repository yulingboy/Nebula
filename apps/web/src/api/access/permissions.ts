import { api } from '@/api/client';
import type { PermissionDefinitionDto, UserItem } from '@/types';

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

export interface AppPermissionPointInput {
  appId?: string;
  module?: string;
  permission?: string;
  name?: string;
  description?: string | null;
}

export function createAppPermissionPoint(input: AppPermissionPointInput): Promise<unknown> {
  return api.post('/permissions/app-points', input);
}

export function updateAppPermissionPoint(
  id: string,
  input: AppPermissionPointInput,
): Promise<unknown> {
  return api.patch(`/permissions/app-points/${encodeURIComponent(id)}`, input);
}

export function deleteAppPermissionPoint(id: string): Promise<{ success: boolean }> {
  return api.delete(`/permissions/app-points/${encodeURIComponent(id)}`);
}
