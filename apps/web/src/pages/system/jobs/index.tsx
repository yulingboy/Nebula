import { usePageBounds } from '@/hooks/use-page-bounds';
import { keys } from '@/app/query-keys';
import { useState } from 'react';
import { Badge, Button, Group, Paper, Table, Text, ThemeIcon, Title } from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { IconClock, IconPlayerPlay } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PagePagination,
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  ScrollRegion,
  SectionTitle,
  TableRegion,
} from '@/components/common/ui';
import { useCan } from '@/hooks/use-me';
import { listJobs, runJob } from '@/api';
import type { JobExecution } from '@/api';
import { formatDateTime } from '@/utils/format';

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
    <Badge size="xs" variant="dot" color={color}>
      {{ SUCCESS: '成功', FAILURE: '失败', PENDING: '等待', RUNNING: '运行中' }[status]}
    </Badge>
  );
}

export function JobsPage() {
  const can = useCan();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: [...keys.jobs, page],
    queryFn: ({ signal }) => listJobs({ page, pageSize: 12 }, signal),
  });
  usePageBounds(page, setPage, query);
  const run = useMutation({
    mutationFn: (id: string) => runJob(id),
    onSettled: async () => {
      await Promise.all(
        [keys.jobs, keys.audit, keys.sessions].map((key) =>
          queryClient.invalidateQueries({ queryKey: key }),
        ),
      );
    },
    onSuccess: async (result) => {
      setPage(1);
      notifications.show({ title: '任务执行成功', message: result.resultSummary, color: 'green' });
    },
  });

  return (
    <PageContainer size="wide">
      <PageHeader
        title="任务管理"
        description="可手动运行维护任务，或在系统设置中启用每日清理。每次执行都会记录结果。"
      />
      {query.isPending ? (
        <LoadingState label="正在读取任务定义…" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-5">
          <div className="grid gap-3 xl:grid-cols-3 max-h-[52%] overflow-y-auto shrink-0">
            {query.data.definitions.map((job) => (
              <Paper key={job.id} p="md">
                <Group align="flex-start" justify="space-between" wrap="nowrap">
                  <Group align="flex-start" wrap="nowrap">
                    <ThemeIcon variant="default" color="gray" size={38}>
                      <IconClock size={19} />
                    </ThemeIcon>
                    <div>
                      <Title order={3}>{job.name}</Title>
                      <Text size="xs" mt={4}>
                        {job.description}
                      </Text>
                    </div>
                  </Group>
                  {can('job:manage') ? (
                    <Button
                      size="xs"
                      variant="default"
                      leftSection={<IconPlayerPlay size={14} />}
                      disabled={run.isPending}
                      loading={run.isPending && run.variables === job.id}
                      onClick={() =>
                        modals.openConfirmModal({
                          title: <strong>确认运行「{job.name}」？</strong>,
                          centered: true,
                          children: <Text size="sm">{job.description} 操作无法撤销。</Text>,
                          labels: { confirm: '运行任务', cancel: '取消' },
                          onConfirm: () => run.mutate(job.id),
                        })
                      }
                    >
                      手动运行
                    </Button>
                  ) : null}
                </Group>
                <Text size="xs" mt="md">
                  触发方式：{job.trigger}
                </Text>
                <Text size="xs" mt={4}>
                  上次执行：
                  {job.lastExecution ? (
                    <>
                      {formatDateTime(job.lastExecution.startedAt)}{' '}
                      <StatusBadge status={job.lastExecution.status} />
                    </>
                  ) : (
                    '尚无记录'
                  )}
                </Text>
              </Paper>
            ))}
          </div>
          <section className="flex min-h-0 flex-1 flex-col">
            <SectionTitle title="执行历史" />
            {query.data.items.length === 0 ? (
              <ScrollRegion>
                <EmptyState title="还没有任务执行记录" description="任务运行后会在这里显示结果。" />
              </ScrollRegion>
            ) : (
              <TableRegion page={page}>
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
                        <Table.Td>
                          {query.data.definitions.find((job) => job.id === execution.jobName)
                            ?.name ?? execution.jobName}
                        </Table.Td>
                        <Table.Td>
                          <StatusBadge status={execution.status} />
                        </Table.Td>
                        <Table.Td>{formatDateTime(execution.startedAt)}</Table.Td>
                        <Table.Td>{formatDateTime(execution.finishedAt)}</Table.Td>
                        <Table.Td>
                          <Text size="xs" c={execution.status === 'FAILURE' ? 'red' : undefined}>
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
              <PagePagination
                total={query.data.pagination.totalPages}
                value={page}
                onChange={setPage}
              />
            ) : null}
          </section>
        </div>
      )}
    </PageContainer>
  );
}
