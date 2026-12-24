import { api } from '@/api/client';
import type { AuditLogItem, Paginated } from '@/types';

export interface AuditLogListParams {
  page: number;
  pageSize: number;
  search?: string;
  status?: string;
}

export interface AuditLogFilters {
  search?: string;
  status?: string | null;
}

export function listAuditLogs(
  params: AuditLogListParams,
  signal?: AbortSignal,
): Promise<Paginated<AuditLogItem>> {
  return api.get('/audit-logs', params, signal);
}

export function getAuditLog(id: string, signal?: AbortSignal): Promise<AuditLogItem> {
  return api.get(`/audit-logs/${id}`, undefined, signal);
}

export function exportAuditLogs(filters: AuditLogFilters): Promise<void> {
  const params = new URLSearchParams();
  if (filters.search) params.set('search', filters.search);
  if (filters.status) params.set('status', filters.status);
  const suffix = params.toString() ? `?${params.toString()}` : '';
  return api.download(
    `/audit-logs/export${suffix}`,
    `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`,
  );
}
