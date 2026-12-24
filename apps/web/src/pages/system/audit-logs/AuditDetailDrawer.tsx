import { keys } from '@/app/query-keys';
import { Badge, ScrollArea, Drawer, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { ErrorState, LoadingState } from '@/components/common/ui';
import { getAuditLog } from '@/api';
import { formatAuditAction, formatAuditStatus } from '@/utils/audit-labels';
import { formatDateTime } from '@/utils/format';

export const statusColors: Record<string, string> = {
  SUCCESS: 'green',
  FAILURE: 'red',
  DENIED: 'orange',
};

function JsonBlock({ value }: { value: unknown }) {
  if (value === null || value === undefined) {
    return (
      <Text size="xs" c="dimmed">
        无
      </Text>
    );
  }
  return (
    <Paper p="sm" bg="var(--mantine-color-default-hover)">
      <ScrollArea.Autosize mah={360}>
        <pre className="ws-code-block">
          <code>{JSON.stringify(value, null, 2)}</code>
        </pre>
      </ScrollArea.Autosize>
    </Paper>
  );
}

export function AuditDetailDrawer({
  selectedId,
  onClose,
}: {
  selectedId: string | null;
  onClose: () => void;
}) {
  const detailQuery = useQuery({
    queryKey: keys.auditDetail(selectedId),
    queryFn: ({ signal }) => getAuditLog(selectedId ?? '', signal),
    enabled: Boolean(selectedId),
  });

  return (
    <Drawer
      opened={Boolean(selectedId)}
      onClose={onClose}
      position="right"
      size="lg"
      title="审计详情"
    >
      {detailQuery.isPending ? (
        <LoadingState />
      ) : detailQuery.isError ? (
        <ErrorState error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
      ) : detailQuery.data ? (
        <Stack gap="md">
          <div>
            <Title order={3}>
              {detailQuery.data.description || formatAuditAction(detailQuery.data.action)}
            </Title>
            <Text size="xs" c="dimmed" ff="monospace" mt={4}>
              {detailQuery.data.action}
            </Text>
          </div>
          <Paper p="md">
            <Stack gap="xs">
              <Group justify="space-between">
                <Text size="xs" c="dimmed">
                  结果
                </Text>
                <Badge size="xs" color={statusColors[detailQuery.data.status] ?? 'gray'}>
                  {formatAuditStatus(detailQuery.data.status)}
                </Badge>
              </Group>
              <Group justify="space-between">
                <Text size="xs" c="dimmed">
                  时间
                </Text>
                <Text size="xs">{formatDateTime(detailQuery.data.createdAt)}</Text>
              </Group>
              <Group justify="space-between">
                <Text size="xs" c="dimmed">
                  操作人
                </Text>
                <Text size="xs">
                  {detailQuery.data.actorName ?? '系统'}（{detailQuery.data.actorType}）
                </Text>
              </Group>
              <Group justify="space-between">
                <Text size="xs" c="dimmed">
                  资源
                </Text>
                <Text size="xs">
                  {detailQuery.data.resourceType} · {detailQuery.data.resourceName ?? '—'}
                </Text>
              </Group>
              <Group justify="space-between">
                <Text size="xs" c="dimmed">
                  请求 ID
                </Text>
                <Text size="xs" ff="monospace">
                  {detailQuery.data.requestId ?? '—'}
                </Text>
              </Group>
              <Group justify="space-between">
                <Text size="xs" c="dimmed">
                  IP 地址
                </Text>
                <Text size="xs">{detailQuery.data.ipAddress ?? '—'}</Text>
              </Group>
              <div>
                <Text size="xs" c="dimmed" mb={2}>
                  User-Agent
                </Text>
                <Text size="xs" className="[overflow-wrap:anywhere]">
                  {detailQuery.data.userAgent ?? '—'}
                </Text>
              </div>
            </Stack>
          </Paper>
          <div>
            <Title order={3} mb="xs">
              变更前
            </Title>
            <JsonBlock value={detailQuery.data.before} />
          </div>
          <div>
            <Title order={3} mb="xs">
              变更后
            </Title>
            <JsonBlock value={detailQuery.data.after} />
          </div>
          <div>
            <Title order={3} mb="xs">
              元数据
            </Title>
            <JsonBlock value={detailQuery.data.metadata} />
          </div>
        </Stack>
      ) : null}
    </Drawer>
  );
}
