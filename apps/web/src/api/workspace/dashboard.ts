import { api } from '@/api/client';
import type { DashboardResponse } from '@/lib/types';

export function getDashboard(): Promise<DashboardResponse> {
  return api.get('/dashboard');
}
