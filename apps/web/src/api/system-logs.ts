import { api } from '@workspace/api-client';

export interface LogEntry {
  id: number;
  time: number;
  level: string;
  message: string;
  context?: string;
  requestId?: string;
  method?: string;
  url?: string;
  statusCode?: number;
  responseTime?: number;
  error?: string;
}

export interface LogsResponse {
  items: LogEntry[];
  buffer: { capacity: number; captured: number; persistent: boolean };
  notice: string;
}

export interface SystemLogListParams {
  level?: string;
  search?: string;
  limit?: number;
}

export function listSystemLogs(params: SystemLogListParams): Promise<LogsResponse> {
  return api.get('/system-logs', params);
}
