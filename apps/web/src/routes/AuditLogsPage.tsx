import { useEffect, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Center,
  Drawer,
  Group,
  Pagination,
  Paper,
  ScrollArea,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconDownload, IconExternalLink, IconSearch } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { EmptyState, ErrorState, LoadingState, PageContainer, PageHeader } from '@/components/ui';
import { useCan } from '@/hooks/use-me';
import { api, downloadFromApi, getErrorMessage } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format';
import type { AuditLogItem, Paginated } from '@/lib/types';

const statusColors: Record<string, string> = {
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
    <Paper p="sm" style={{ background: 'var(--mantine-color-default-hover)' }}>
      <pre className="ws-code-block">
        <code>{JSON.stringify(value, null, 2)}</code>
      </pre>
    </Paper>
  );
}

export function AuditLogsPage() {
  const can = useCan();
  const [searchInput, setSearchInput] = useState('');
  const [search] = useDebouncedValue(searchInput, 300);
  const [status, setStatus] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  useEffect(() => setPage(1), [search, status]);

  const query = useQuery({
    queryKey: ['audit-logs', { page, search, status }],
    queryFn: () =>
      api.get<Paginated<AuditLogItem>>('/audit-logs', {
        page,
        pageSize: 15,
        search: search || undefined,
        status: status ?? undefined,
      }),
  });
  const detailQuery = useQuery({
    queryKey: ['audit-log', selectedId],
    queryFn: () => api.get<AuditLogItem>(`/audit-logs/${selectedId}`),
    enabled: Boolean(selectedId),
  });

  const exportCsv = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (status) params.set('status', status);
      const suffix = params.toString() ? `?${params.toString()}` : '';
      await downloadFromApi(
        `/audit-logs/export${suffix}`,
        `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`,
      );
      notifications.show({
        title: '导出已开始',
        message: 'CSV 文件已下载（最多 5000 行）',
        color: 'green',
      });
    } catch (error) {
      notifications.show({ title: '导出失败', message: getErrorMessage(error), color: 'red' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <PageContainer size="wide">
      <PageHeader
        title="审计日志"
        description="记录业务操作、安全事件、资源授权与系统设置变更。快照经过字段白名单与敏感键过滤，不保存密码、token 或解密后的凭据。"
        actions={
          can('audit:export') ? (
            <Button
              variant="default"
              leftSection={<IconDownload size={16} />}
              loading={exporting}
              onClick={() => void exportCsv()}
            >
              导出 CSV
            </Button>
          ) : undefined
        }
      />
      <Alert variant="light" color="gray" mb="md">
        <Text size="xs">
          审计日志只读，不提供修改或删除接口。导出操作本身也会被记录。查询会按权限与过滤条件在服务端执行。
        </Text>
      </Alert>
      <Group mb="md" gap="sm" wrap="wrap">
        <TextInput
          placeholder="搜索操作、操作人、资源或请求 ID"
          leftSection={<IconSearch size={16} />}
          value={searchInput}
          onChange={(event) => setSearchInput(event.currentTarget.value)}
          w={{ base: '100%', sm: 340 }}
        />
        <Select
          placeholder="全部结果"
          clearable
          data={[
            { value: 'SUCCESS', label: '成功' },
            { value: 'FAILURE', label: '失败' },
            { value: 'DENIED', label: '拒绝' },
          ]}
          value={status}
          onChange={setStatus}
          w={140}
        />
        <div className="flex-1" />
        {query.data ? (
          <Text size="xs" c="dimmed">
            共 {query.data.pagination.total} 条记录
          </Text>
        ) : null}
      </Group>
      {query.isPending ? (
        <LoadingState label="正在加载审计日志…" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState
          title="没有符合条件的审计日志"
          description="业务操作、登录与权限变更后会自动出现记录。"
        />
      ) : (
        <Paper>
          <ScrollArea type="auto">
            <Table miw={960} fz="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>时间</Table.Th>
                  <Table.Th>操作人</Table.Th>
                  <Table.Th>操作</Table.Th>
                  <Table.Th>资源</Table.Th>
                  <Table.Th>结果</Table.Th>
                  <Table.Th />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {query.data.items.map((log) => (
                  <Table.Tr
                    key={log.id}
                    className="cursor-pointer"
                    onClick={() => setSelectedId(log.id)}
                  >
                    <Table.Td style={{ whiteSpace: 'nowrap' }}>
                      {formatDateTime(log.createdAt)}
                    </Table.Td>
                    <Table.Td>
                      <Text size="xs">{log.actorName ?? '系统'}</Text>
                      <Text size="10px" c="dimmed">
                        {log.actorType}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <Text size="xs" ff="monospace">
                        {log.action}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <Text size="xs">{log.resourceName ?? '—'}</Text>
                      <Text size="10px" c="dimmed">
                        {log.resourceType}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <Badge size="xs" variant="light" color={statusColors[log.status] ?? 'gray'}>
                        {log.status}
                      </Badge>
                    </Table.Td>
                    <Table.Td>
                      <IconExternalLink size={14} />
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </ScrollArea>
        </Paper>
      )}
      {query.data && query.data.pagination.totalPages > 1 ? (
        <Center mt="md">
          <Pagination
            total={query.data.pagination.totalPages}
            value={page}
            onChange={setPage}
            size="sm"
          />
        </Center>
      ) : null}

      <Drawer
        opened={Boolean(selectedId)}
        onClose={() => setSelectedId(null)}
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
              <Title order={3}>{detailQuery.data.description || detailQuery.data.action}</Title>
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
                    {detailQuery.data.status}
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
                  <Text size="xs" style={{ overflowWrap: 'anywhere' }}>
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
    </PageContainer>
  );
}
