import { keys } from '@/app/query-keys';
import { useQuery } from '@tanstack/react-query';
import { getSetupStatus } from '@/api';

const DEFAULT_SITE_NAME = 'Workspace';
const DEFAULT_SITE_DESCRIPTION = '自托管应用管理平台';

export function useSiteBranding() {
  const query = useQuery({
    queryKey: keys.setup,
    queryFn: getSetupStatus,
    staleTime: 60_000,
    retry: false,
  });
  const name = query.data?.siteName;
  const description = query.data?.siteDescription;
  return {
    name: typeof name === 'string' && name.trim() ? name : DEFAULT_SITE_NAME,
    description:
      typeof description === 'string' && description.trim()
        ? description
        : DEFAULT_SITE_DESCRIPTION,
  };
}
