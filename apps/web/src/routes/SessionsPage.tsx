import { useEffect, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Center,
  Group,
  Pagination,
  Paper,
  ScrollArea,
  Select,
  Table,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { IconDeviceDesktop, IconLogout, IconSearch } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { EmptyState, ErrorState, LoadingState, PageContainer, PageHeader } from '@/components/ui';
import { useCan } from '@/hooks/use-me';
import { api, getErrorMessage } from '@/lib/api-client';
import { formatDateTime, formatRelative } from '@/lib/format';
import type { Paginated, SessionItem } from '@/lib/types';

export function SessionsPage() {
  const can = useCan();
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [search] = useDebouncedValue(searchInput, 300);
  const [active, setActive] = useState<string | null>('true');
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [search, active]);

  const query = useQuery({
    queryKey: ['sessions', { page, search, active }],
    queryFn: () =>
      api.get<Paginated<SessionItem>>('/sessions', {
        page,
        pageSize: 12,
        search: search || undefined,
        active: active ?? undefined,
      }),
  });
  const revoke = useMutation({
    mutationFn: (session: SessionItem) => api.delete(`/sessions/${session.id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['sessions'] });
      notifications.show({
        title: '会话已撤销',
        message: '该用户需要使用新的登录流程重新认证',
        color: 'green',
      });
    },
    onError: (error) =>
      notifications.show({ title: '撤销失败', message: getErrorMessage(error), color: 'red' }),
  });
  const confirmRevoke = (session: SessionItem) => {
    modals.openConfirmModal({
      title: '撤销用户会话',
      centered: true,
      children: (
        <Text size="sm">
          确定强制「{session.userName}」（{session.userEmail}
          ）的这个会话下线吗？其对应浏览器的下一次请求将被拒绝。
        </Text>
      ),
      labels: { confirm: '撤销会话', cancel: '取消' },
      confirmProps: { color: 'red' },
      onConfirm: () => revoke.mutate(session),
    });
  };

  return (
    <PageContainer size="wide">
      <PageHeader
        title="会话管理"
        description="查看登录设备、IP、创建与过期时间，并撤销可疑会话。接口不会返回原始会话 token。"
      />
      <Group mb="md" gap="sm" wrap="wrap">
        <TextInput
          placeholder="搜索用户、IP 或 User-Agent"
          leftSection={<IconSearch size={16} />}
          value={searchInput}
          onChange={(event) => setSearchInput(event.currentTarget.value)}
          w={{ base: '100%', sm: 300 }}
        />
        <Select
          placeholder="全部会话"
          clearable
          data={[
            { value: 'true', label: '仅活跃会话' },
            { value: 'false', label: '已过期会话' },
          ]}
          value={active}
          onChange={setActive}
          w={160}
        />
        <div className="flex-1" />
        {query.data ? (
          <Text size="xs" c="dimmed">
            共 {query.data.pagination.total} 条会话
          </Text>
        ) : null}
      </Group>
      {query.isPending ? (
        <LoadingState label="正在加载会话…" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState icon={<IconDeviceDesktop size={22} />} title="没有符合条件的会话" />
      ) : (
        <Paper>
          <ScrollArea type="auto">
            <Table miw={980} fz="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>用户</Table.Th>
                  <Table.Th>设备 / User-Agent</Table.Th>
                  <Table.Th>IP 地址</Table.Th>
                  <Table.Th>创建时间</Table.Th>
                  <Table.Th>过期时间</Table.Th>
                  <Table.Th>状态</Table.Th>
                  <Table.Th />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {query.data.items.map((session) => (
                  <Table.Tr key={session.id}>
                    <Table.Td>
                      <Text size="sm" fw={500}>
                        {session.userName}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {session.userEmail}
                      </Text>
                    </Table.Td>
                    <Table.Td className="max-w-[320px]">
                      <Text size="xs" lineClamp={2} title={session.userAgent ?? undefined}>
                        {session.userAgent || '未知 User-Agent'}
                      </Text>
                    </Table.Td>
                    <Table.Td>{session.ipAddress || '—'}</Table.Td>
                    <Table.Td>{formatDateTime(session.createdAt)}</Table.Td>
                    <Table.Td title={formatDateTime(session.expiresAt)}>
                      {formatRelative(session.expiresAt)}
                    </Table.Td>
                    <Table.Td>
                      <Group gap={4}>
                        <Badge size="xs" variant="light" color={session.active ? 'green' : 'gray'}>
                          {session.active ? '活跃' : '已过期'}
                        </Badge>
                        {session.isCurrent ? (
                          <Badge size="xs" variant="light" color="blue">
                            当前会话
                          </Badge>
                        ) : null}
                      </Group>
                    </Table.Td>
                    <Table.Td>
                      {can('session:revoke') ? (
                        <Tooltip
                          label={session.isCurrent ? '请从用户菜单退出当前会话' : '撤销此会话'}
                        >
                          <span>
                            <ActionIcon
                              variant="subtle"
                              color="red"
                              disabled={session.isCurrent || !session.active}
                              aria-label="撤销会话"
                              loading={revoke.isPending && revoke.variables?.id === session.id}
                              onClick={() => confirmRevoke(session)}
                            >
                              <IconLogout size={16} />
                            </ActionIcon>
                          </span>
                        </Tooltip>
                      ) : null}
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
    </PageContainer>
  );
}
