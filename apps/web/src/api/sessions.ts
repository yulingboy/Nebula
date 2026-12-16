import { api } from '@workspace/api-client';
import type { Paginated, SessionItem } from '@/lib/types';

export interface SessionListParams {
  page: number;
  pageSize: number;
  search?: string;
  active?: string;
}

export function listSessions(params: SessionListParams): Promise<Paginated<SessionItem>> {
  return api.get('/sessions', params);
}

export function revokeSession(id: string): Promise<void> {
  return api.delete(`/sessions/${id}`);
}
