import { useState } from 'react';
import {
  Badge,
  Button,
  Center,
  Group,
  Pagination,
  Paper,
  Table,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { IconClock, IconPlayerPlay } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  SectionTitle,
  TableRegion,
} from '@/components/common/ui';
import { useCan } from '@/hooks/use-me';
import { api, getErrorMessage } from '@workspace/api-client';
import { formatDateTime } from '@/lib/format';
import type { Paginated } from '@/lib/types';

interface JobExecution {
  id: string;
  jobName: string;
  status: 'PENDING' | 'RUNNING' | 'SUCCESS' | 'FAILURE';
  startedAt: string;
  finishedAt: string | null;
  errorSummary: string | null;
  resultSummary: string | null;
  createdAt: string;
}

interface JobDefinition {
  id: string;
  name: string;
  description: string;
  trigger: string;
  lastExecution: JobExecution | null;
}

interface JobsResponse {
  definitions: JobDefinition[];
  items: JobExecution[];
  pagination: Paginated<JobExecution>['pagination'];
}

function StatusBadge({ status }: { status: JobExecution['status'] }) {
  const color =
    status === 'SUCCESS'
      ? 'green'
      : status === 'FAILURE'
        ? 'red'
        : status === 'RUNNING'
          ? 'blue'
          : 'gray';
  return (
    <Badge size="xs" variant="light" color={color}>
      {status}
    </Badge>
  );
}

export function JobsPage() {
  const can = useCan();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['jobs', page],
    queryFn: () => api.get<JobsResponse>('/jobs', { page, pageSize: 12 }),
  });
  const run = useMutation({
    mutationFn: (id: string) => api.post<{ resultSummary: string }>(`/jobs/${id}/run`),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ['jobs'] });
      notifications.show({ title: '任务执行成功', message: result.resultSummary, color: 'green' });
    },
    onError: (error) =>
      notifications.show({ title: '任务执行失败', message: getErrorMessage(error), color: 'red' }),
  });

  return (
    <PageContainer size="wide">
      <PageHeader
        title="任务管理"
        description="内置维护任务需要手动触发，每次执行都会写入 job_executions 与审计日志。可靠队列（BullMQ）将在按需阶段启用。"
      />
      {query.isPending ? (
        <LoadingState label="正在读取任务定义…" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-5">
          <div className="grid gap-4 lg:grid-cols-2">
            {query.data.definitions.map((job) => (
              <Paper key={job.id} p="lg">
                <Group align="flex-start" justify="space-between" wrap="nowrap">
                  <Group align="flex-start" wrap="nowrap">
                    <ThemeIcon variant="light" color="gray" size={38} radius="md">
                      <IconClock size={19} />
                    </ThemeIcon>
                    <div>
                      <Title order={3}>{job.name}</Title>
                      <Text size="xs" c="dimmed" mt={4}>
                        {job.description}
                      </Text>
                    </div>
                  </Group>
                  {can('job:manage') ? (
                    <Button
                      size="xs"
                      variant="light"
                      leftSection={<IconPlayerPlay size={14} />}
                      loading={run.isPending && run.variables === job.id}
                      onClick={() =>
                        modals.openConfirmModal({
                          title: `运行「${job.name}」`,
                          centered: true,
                          children: (
                            <Text size="sm">
                              此操作会立即修改数据库中的过期记录，并写入审计日志。确认继续吗？
                            </Text>
                          ),
                          labels: { confirm: '运行任务', cancel: '取消' },
                          onConfirm: () => run.mutate(job.id),
                        })
                      }
                    >
                      手动运行
                    </Button>
                  ) : null}
                </Group>
                <Text size="xs" c="dimmed" mt="md">
                  触发方式：{job.trigger}
                </Text>
                <Text size="xs" c="dimmed" mt={4}>
                  上次执行：
                  {job.lastExecution
                    ? `${formatDateTime(job.lastExecution.startedAt)} · ${job.lastExecution.status}`
                    : '尚无记录'}
                </Text>
              </Paper>
            ))}
          </div>
          <section className="flex min-h-0 flex-1 flex-col">
            <SectionTitle title="执行历史" />
            {query.data.items.length === 0 ? (
              <EmptyState
                title="还没有任务执行记录"
                description="管理员手动运行一次任务后会出现在这里。"
              />
            ) : (
              <TableRegion>
                <Table miw={720} fz="sm">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>任务</Table.Th>
                      <Table.Th>状态</Table.Th>
                      <Table.Th>开始时间</Table.Th>
                      <Table.Th>结束时间</Table.Th>
                      <Table.Th>结果</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {query.data.items.map((execution) => (
                      <Table.Tr key={execution.id}>
                        <Table.Td>{execution.jobName}</Table.Td>
                        <Table.Td>
                          <StatusBadge status={execution.status} />
                        </Table.Td>
                        <Table.Td>{formatDateTime(execution.startedAt)}</Table.Td>
                        <Table.Td>{formatDateTime(execution.finishedAt)}</Table.Td>
                        <Table.Td>
                          <Text size="xs" c={execution.status === 'FAILURE' ? 'red' : 'dimmed'}>
                            {execution.resultSummary || execution.errorSummary || '—'}
                          </Text>
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </TableRegion>
            )}
            {query.data.pagination.totalPages > 1 ? (
              <Center mt="sm" className="shrink-0">
                <Pagination
                  total={query.data.pagination.totalPages}
                  value={page}
                  onChange={setPage}
                  size="sm"
                />
              </Center>
            ) : null}
          </section>
        </div>
      )}
    </PageContainer>
  );
}
