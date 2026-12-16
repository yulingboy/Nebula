import { useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Code,
  Group,
  Paper,
  ScrollArea,
  Select,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconInfoCircle, IconRefresh, IconSearch } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { ErrorState, LoadingState, PageContainer, PageHeader } from '@/components/ui';
import { api } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format';

interface LogEntry {
  id: number;
  time: number;
  level: string;
  message: string;
  context?: string;
  requestId?: string;
  method?: string;
  url?: string;
  statusCode?: number;
  responseTime?: number;
  error?: string;
}

interface LogsResponse {
  items: LogEntry[];
  buffer: { capacity: number; captured: number; persistent: boolean };
  notice: string;
}

const levelColors: Record<string, string> = {
  trace: 'gray',
  debug: 'gray',
  info: 'blue',
  warn: 'orange',
  error: 'red',
  fatal: 'red',
};

export function SystemLogsPage() {
  const [level, setLevel] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [search] = useDebouncedValue(searchInput, 300);
  const query = useQuery({
    queryKey: ['system-logs', { level, search }],
    queryFn: () =>
      api.get<LogsResponse>('/system-logs', {
        level: level ?? undefined,
        search: search || undefined,
        limit: 250,
      }),
  });
  return (
    <PageContainer size="fluid">
      <PageHeader
        title="系统日志"
        description="Pino 运行日志的进程内环形缓冲，用于快速排障。这里不是持久化日志存储。"
        actions={
          <Button
            variant="default"
            leftSection={<IconRefresh size={15} />}
            onClick={() => void query.refetch()}
            loading={query.isFetching}
          >
            刷新
          </Button>
        }
      />
      <Alert variant="light" color="gray" icon={<IconInfoCircle size={17} />} mb="md">
        <Text size="xs">
          {query.data?.notice ??
            '只保留当前 API 进程最近 300 条日志；重启后清空。详细请求数据不会记录请求体与凭据。'}
        </Text>
      </Alert>
      <Group mb="md" gap="sm">
        <TextInput
          placeholder="搜索消息、URL 或请求 ID"
          leftSection={<IconSearch size={15} />}
          value={searchInput}
          onChange={(event) => setSearchInput(event.currentTarget.value)}
          w={280}
        />
        <Select
          placeholder="全部级别"
          clearable
          data={[
            { value: 'info', label: 'info' },
            { value: 'warn', label: 'warn' },
            { value: 'error', label: 'error' },
            { value: 'debug', label: 'debug' },
            { value: 'fatal', label: 'fatal' },
          ]}
          value={level}
          onChange={setLevel}
          w={140}
        />
        {query.data ? (
          <Text size="xs" c="dimmed">
            缓冲区 {query.data.buffer.captured} / {query.data.buffer.capacity} 条
          </Text>
        ) : null}
      </Group>
      {query.isPending ? (
        <LoadingState label="正在读取运行日志缓冲…" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Paper>
          <ScrollArea type="auto">
            <Table miw={980} fz="xs">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>时间</Table.Th>
                  <Table.Th>级别</Table.Th>
                  <Table.Th>消息</Table.Th>
                  <Table.Th>请求</Table.Th>
                  <Table.Th>耗时</Table.Th>
                  <Table.Th>请求 ID</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {query.data.items.length === 0 ? (
                  <Table.Tr>
                    <Table.Td colSpan={6}>
                      <Text c="dimmed" ta="center" py="lg">
                        当前过滤条件下没有日志
                      </Text>
                    </Table.Td>
                  </Table.Tr>
                ) : (
                  query.data.items.map((item) => (
                    <Table.Tr key={item.id}>
                      <Table.Td style={{ whiteSpace: 'nowrap' }}>
                        {formatDateTime(new Date(item.time))}
                      </Table.Td>
                      <Table.Td>
                        <Badge size="xs" variant="light" color={levelColors[item.level] ?? 'gray'}>
                          {item.level}
                        </Badge>
                      </Table.Td>
                      <Table.Td>
                        <Text size="xs" fw={500}>
                          {item.message}
                          {item.error ? `：${item.error}` : ''}
                        </Text>
                        {item.context ? (
                          <Text size="xs" c="dimmed">
                            {item.context}
                          </Text>
                        ) : null}
                      </Table.Td>
                      <Table.Td>
                        {item.method ? (
                          <Text size="xs">
                            {item.method} {item.url}
                            {item.statusCode ? ` · ${item.statusCode}` : ''}
                          </Text>
                        ) : (
                          '—'
                        )}
                      </Table.Td>
                      <Table.Td>
                        {item.responseTime !== undefined ? `${item.responseTime} ms` : '—'}
                      </Table.Td>
                      <Table.Td>
                        {item.requestId ? <Code>{item.requestId.slice(0, 12)}…</Code> : '—'}
                      </Table.Td>
                    </Table.Tr>
                  ))
                )}
              </Table.Tbody>
            </Table>
          </ScrollArea>
        </Paper>
      )}
    </PageContainer>
  );
}
