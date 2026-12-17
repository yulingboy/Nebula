import { api } from '@/api/client';
import type { SetupStatusDto } from '@/types';

export interface InitializeSetupInput {
  token: string;
  name: string;
  email: string;
  password: string;
}

export function getSetupStatus(): Promise<SetupStatusDto> {
  return api.get('/setup/status');
}

export function initializeSetup(input: InitializeSetupInput): Promise<void> {
  return api.post('/setup/initialize', input);
}
