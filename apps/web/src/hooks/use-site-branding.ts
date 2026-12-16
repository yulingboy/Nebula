import { useQuery } from '@tanstack/react-query';
import { api } from '@workspace/api-client';
import type { SettingsResponse } from '@/lib/types';

const DEFAULT_SITE_NAME = 'Workspace';
const DEFAULT_SITE_DESCRIPTION = '自托管应用管理平台';

export function useSiteBranding() {
  const query = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.get<SettingsResponse>('/settings'),
    staleTime: 60_000,
    retry: false,
  });
  const name = query.data?.values['general.siteName'];
  const description = query.data?.values['general.siteDescription'];
  return {
    name: typeof name === 'string' && name.trim() ? name : DEFAULT_SITE_NAME,
    description:
      typeof description === 'string' && description.trim()
        ? description
        : DEFAULT_SITE_DESCRIPTION,
  };
}
