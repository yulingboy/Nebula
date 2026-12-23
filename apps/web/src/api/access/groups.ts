import { api } from '@/api/client';
import type { GroupDetail, GroupsResponse, GroupSummary } from '@/types';

export interface CreateGroupInput {
  name: string;
  description: string;
  color: string;
}

export interface UpdateGroupInput {
  name?: string;
  description?: string;
  color?: string;
}

export function listGroups(): Promise<GroupsResponse> {
  return api.get('/groups');
}

export function getGroup(id: string, signal: AbortSignal): Promise<GroupDetail> {
  return api.get(`/groups/${id}`, undefined, signal);
}

export function listGroupOptions(): Promise<{ items: GroupSummary[] }> {
  return api.get('/groups/options');
}

export function createGroup(input: CreateGroupInput): Promise<Pick<GroupDetail, 'id' | 'name'>> {
  return api.post('/groups', input);
}

export function updateGroup(
  id: string,
  input: UpdateGroupInput,
): Promise<Pick<GroupDetail, 'id' | 'name'>> {
  return api.patch(`/groups/${id}`, input);
}

export function updateGroupMembers(
  id: string,
  changes: { added: string[]; removed: string[]; version: string },
): Promise<unknown> {
  return api.patch(`/groups/${id}/members`, changes);
}

export function updateGroupPermissions(
  id: string,
  permissions: string[],
  version: string,
): Promise<unknown> {
  return api.put(`/groups/${id}/permissions`, { permissions, version });
}

export function deleteGroup(id: string): Promise<void> {
  return api.delete(`/groups/${id}`);
}
