import { Text } from '@mantine/core';
import { Link } from 'react-router';

export function Brand() {
  return (
    <Link to="/dashboard" className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" width={28} height={28} className="rounded-md" />
      <Text fw={700} size="md" className="tracking-tight">
        Workspace
      </Text>
    </Link>
  );
}
