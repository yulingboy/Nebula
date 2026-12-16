import { api } from '@workspace/api-client';

export interface Check {
  ok: boolean;
  latencyMs: number | null;
  error?: string;
}

export interface HealthResponse {
  ok: boolean;
  checks: { database: Check; redis: Check };
  version: string;
  uptimeSeconds: number;
  runtime: { name: string; version: string; platform: string; arch: string };
  memory: { rssBytes: number; heapUsedBytes: number; heapTotalBytes: number };
  logBuffer: { capacity: number; captured: number; persistent: boolean };
  timestamp: string;
}

export function getSystemHealth(): Promise<HealthResponse> {
  return api.get('/system/health');
}
