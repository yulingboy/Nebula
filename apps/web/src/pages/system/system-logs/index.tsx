import { keys } from '@/app/query-keys';
import { useState } from 'react';
import { Alert, Badge, Button, Code, Group, Select, Table, Text, TextInput } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconInfoCircle, IconRefresh, IconSearch } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import {
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  TableRegion,
} from '@/components/common/ui';
import { listSystemLogs } from '@/api';
import { formatDateTime } from '@/utils/format';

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
  const [cursors, setCursors] = useState<number[]>([]);
  const before = cursors.at(-1);
  const query = useQuery({
    staleTime: 0,
    queryKey: [...keys.systemLogs, { level, search, before }],
    queryFn: () =>
      listSystemLogs({
        level: level ?? undefined,
        search: search || undefined,
        limit: 250,
        before,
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
            onClick={() => {
              setCursors([]);
              if (!before) void query.refetch();
            }}
            loading={query.isFetching}
          >
            刷新
          </Button>
        }
      />
      <Alert
        variant="default"
        color="gray"
        icon={<IconInfoCircle size={17} />}
        mb="md"
        className="shrink-0"
      >
        <Text size="xs">{query.data?.notice ?? '日志仅保留在当前 API 进程中，重启后清空。'}</Text>
      </Alert>
      <Group mb="md" gap="sm" className="shrink-0">
        <TextInput
          placeholder="搜索消息、URL 或请求 ID"
          leftSection={<IconSearch size={15} />}
          value={searchInput}
          onChange={(event) => {
            setCursors([]);
            setSearchInput(event.currentTarget.value);
          }}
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
            { value: 'trace', label: 'trace' },
            { value: 'fatal', label: 'fatal' },
          ]}
          value={level}
          onChange={(value) => {
            setCursors([]);
            setLevel(value);
          }}
          w={140}
        />
        {query.data ? (
          <Text size="xs">
            缓冲区 {query.data.buffer.captured} / {query.data.buffer.capacity} 条
          </Text>
        ) : null}
      </Group>
      {query.isPending ? (
        <LoadingState label="正在读取运行日志缓冲…" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <TableRegion>
          <Table miw={980} fz="xs">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>时间</Table.Th>
                <Table.Th miw={88}>级别</Table.Th>
                <Table.Th>消息</Table.Th>
                <Table.Th>请求</Table.Th>
                <Table.Th>耗时</Table.Th>
                <Table.Th miw={144}>请求 ID</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {query.data.items.length === 0 ? (
                <Table.Tr>
                  <Table.Td colSpan={6}>
                    <Text ta="center" py="lg">
                      当前过滤条件下没有日志
                    </Text>
                  </Table.Td>
                </Table.Tr>
              ) : (
                query.data.items.map((item) => (
                  <Table.Tr key={item.id}>
                    <Table.Td className="whitespace-nowrap">
                      {formatDateTime(new Date(item.time))}
                    </Table.Td>
                    <Table.Td>
                      <Badge size="xs" variant="dot" color={levelColors[item.level] ?? 'gray'}>
                        {item.level}
                      </Badge>
                    </Table.Td>
                    <Table.Td>
                      <Text size="xs" fw={500}>
                        {item.message}
                        {item.error ? `：${item.error}` : ''}
                      </Text>
                      {item.context ? <Text size="xs">{item.context}</Text> : null}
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
                    <Table.Td className="whitespace-nowrap">
                      {item.responseTime !== undefined ? `${item.responseTime} ms` : '—'}
                    </Table.Td>
                    <Table.Td>
                      {item.requestId ? (
                        <Code className="whitespace-nowrap">{item.requestId.slice(0, 12)}…</Code>
                      ) : (
                        '—'
                      )}
                    </Table.Td>
                  </Table.Tr>
                ))
              )}
            </Table.Tbody>
          </Table>
        </TableRegion>
      )}
      {(before || query.data?.nextBefore) && (
        <Group justify="center" mt="sm">
          <Button
            size="xs"
            variant="default"
            disabled={!before}
            onClick={() => setCursors((current) => current.slice(0, -1))}
          >
            较新日志
          </Button>
          <Button
            size="xs"
            variant="default"
            disabled={!query.data?.nextBefore}
            onClick={() => {
              const cursor = query.data?.nextBefore;
              if (cursor) setCursors((current) => [...current, cursor]);
            }}
          >
            较早日志
          </Button>
        </Group>
      )}
    </PageContainer>
  );
}
