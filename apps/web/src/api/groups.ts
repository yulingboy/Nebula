import { api } from '@workspace/api-client';
import type { GroupDetail, GroupsResponse, GroupSummary } from '@/lib/types';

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

export function listGroupOptions(): Promise<{ items: GroupSummary[] }> {
  return api.get('/groups/options');
}

export function createGroup(input: CreateGroupInput): Promise<GroupDetail> {
  return api.post('/groups', input);
}

export function updateGroup(id: string, input: UpdateGroupInput): Promise<GroupDetail> {
  return api.patch(`/groups/${id}`, input);
}

export function updateGroupMembers(id: string, userIds: string[]): Promise<unknown> {
  return api.put(`/groups/${id}/members`, { userIds });
}

export function updateGroupPermissions(id: string, permissions: string[]): Promise<unknown> {
  return api.put(`/groups/${id}/permissions`, { permissions });
}

export function deleteGroup(id: string): Promise<void> {
  return api.delete(`/groups/${id}`);
}
