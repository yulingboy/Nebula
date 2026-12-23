import { keys } from '@/app/query-keys';
import { Text } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { getDashboard } from '@/api';
import type { DashboardResponse } from '@/types';

const statLabels: Record<string, string> = {
  apps: '应用',
  users: '用户',
  groups: '群组',
  activeSessions: '活跃会话',
};

export function SystemOverviewWidget() {
  const query = useQuery({ queryKey: keys.dashboard, queryFn: getDashboard });
  if (query.isPending) return <Text size="sm">正在读取…</Text>;
  if (query.isError)
    return (
      <Text size="sm" c="red">
        概览暂时不可用
      </Text>
    );
  const stats: DashboardResponse['stats'] = query.data.stats;
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
      {Object.entries(statLabels).map(([key, label]) => (
        <div
          key={key}
          className="rounded-md border border-[var(--mantine-color-default-border)] p-3"
        >
          <Text size="xs">{label}</Text>
          <Text fw={600} size="lg" mt={2}>
            {stats[key] ?? '—'}
          </Text>
        </div>
      ))}
    </div>
  );
}
