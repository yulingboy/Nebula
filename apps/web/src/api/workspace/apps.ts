import { api } from '@/api/client';
import type { AppAccessLevel } from '@workspace/contracts';
import type { AppHealthCheckConfig, AppHealthCheckResult, AppItem, Paginated } from '@/types';

export interface AppListParams {
  page: number;
  pageSize: number;
  search?: string;
  categoryId?: string;
  favorite?: boolean;
}

export interface AppUpsertInput {
  name: string;
  slug: string;
  url: string;
  description: string | null;
  categoryId: string | null;
  iconId?: string | null;
  healthCheckConfig?: AppHealthCheckConfig | null;
}

export interface AppAccessInput {
  groupId: string;
  level: AppAccessLevel;
}

export interface TransferAppOwnerResult {
  success: boolean;
  ownerId: string;
}

export function listApps(params: AppListParams, signal?: AbortSignal): Promise<Paginated<AppItem>> {
  return api.get('/apps', params, signal);
}

export function createApp(input: AppUpsertInput): Promise<AppItem> {
  return api.post('/apps', input);
}

export function updateApp(id: string, input: AppUpsertInput): Promise<AppItem> {
  return api.patch(`/apps/${id}`, input);
}

export function deleteApp(id: string): Promise<void> {
  return api.delete(`/apps/${id}`);
}

export function setAppFavorite(id: string, favorite: boolean): Promise<void> {
  return favorite ? api.post(`/apps/${id}/favorite`) : api.delete(`/apps/${id}/favorite`);
}

export function updateAppAccess(id: string, grants: AppAccessInput[]): Promise<void> {
  return api.put(`/apps/${id}/access`, { grants });
}

export function transferAppOwner(id: string, ownerId: string): Promise<TransferAppOwnerResult> {
  return api.put(`/apps/${id}/owner`, { ownerId });
}

export function checkAppHealth(id: string): Promise<AppHealthCheckResult> {
  return api.post(`/apps/${id}/health-check`);
}
