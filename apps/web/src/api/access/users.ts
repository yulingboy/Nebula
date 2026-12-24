import { api } from '@/api/client';
import type { GroupMember, MeResponse, Paginated, UserItem } from '@/types';

export interface UserListParams {
  page: number;
  pageSize: number;
  search?: string;
  status?: string;
}

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
}

export interface UpdateUserInput {
  name?: string;
  disabled?: boolean;
}

export interface CreateUserResult {
  id: string;
  name: string;
  email: string;
}

export function getMe(): Promise<MeResponse> {
  return api.get('/users/me');
}

export function userOptions(
  params: UserListParams,
  signal: AbortSignal,
): Promise<Paginated<GroupMember>> {
  return api.get('/users/options', { ...params, search: params.search || undefined }, signal);
}

export function listUsers(
  params: UserListParams,
  signal?: AbortSignal,
): Promise<Paginated<UserItem>> {
  return api.get('/users', params, signal);
}

export function createUser(input: CreateUserInput): Promise<CreateUserResult> {
  return api.post('/users', input);
}

export function updateUser(id: string, input: UpdateUserInput): Promise<void> {
  return api.patch(`/users/${id}`, input);
}

export function deleteUser(id: string): Promise<void> {
  return api.delete(`/users/${id}`);
}

export function updateMyAvatar(image: string | null): Promise<{ image: string | null }> {
  return api.patch('/users/me', { image });
}
