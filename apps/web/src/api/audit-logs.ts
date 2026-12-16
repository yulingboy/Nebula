import { api, downloadFromApi } from '@workspace/api-client';
import type { AuditLogItem, Paginated } from '@/lib/types';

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

export function listAuditLogs(params: AuditLogListParams): Promise<Paginated<AuditLogItem>> {
  return api.get('/audit-logs', params);
}

export function getAuditLog(id: string): Promise<AuditLogItem> {
  return api.get(`/audit-logs/${id}`);
}

export function exportAuditLogs(filters: AuditLogFilters): Promise<void> {
  const params = new URLSearchParams();
  if (filters.search) params.set('search', filters.search);
  if (filters.status) params.set('status', filters.status);
  const suffix = params.toString() ? `?${params.toString()}` : '';
  return downloadFromApi(
    `/audit-logs/export${suffix}`,
    `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`,
  );
}
