import { api } from '@workspace/api-client';
import type { SettingsResponse } from '@/lib/types';

export function getSettings(): Promise<SettingsResponse> {
  return api.get('/settings');
}

export function updateSettings(
  values: Record<string, unknown>,
): Promise<{ values: Record<string, unknown> }> {
  return api.patch('/settings', { values });
}
