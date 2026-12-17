import { Text } from '@mantine/core';
import { Link } from 'react-router';
import { useSiteBranding } from '@/hooks/use-site-branding';

export function Brand() {
  const branding = useSiteBranding();
  return (
    <Link to="/dashboard" className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" width={28} height={28} className="rounded-md" />
      <Text fw={700} size="md" className="tracking-tight">
        {branding.name}
      </Text>
    </Link>
  );
}
