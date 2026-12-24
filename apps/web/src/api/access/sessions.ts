import { api } from '@/api/client';
import type { Paginated, SessionItem } from '@/types';

export interface SessionListParams {
  page: number;
  pageSize: number;
  search?: string;
  active?: string;
}

export function listSessions(
  params: SessionListParams,
  signal?: AbortSignal,
): Promise<Paginated<SessionItem>> {
  return api.get('/sessions', params, signal);
}

export function revokeSession(id: string): Promise<void> {
  return api.delete(`/sessions/${id}`);
}
