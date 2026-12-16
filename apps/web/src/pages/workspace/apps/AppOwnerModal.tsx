import { useState } from 'react';
import { Button, Group, Modal, Select, Stack, Text } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@workspace/api-client';
import type { AppItem, Paginated, UserItem } from '@/lib/types';

export function AppOwnerModal({ app, onClose }: { app: AppItem; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 250);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const usersQuery = useQuery({
    queryKey: ['users', 'app-owner', debouncedSearch],
    queryFn: () =>
      api.get<Paginated<UserItem>>('/users', {
        page: 1,
        pageSize: 20,
        search: debouncedSearch || undefined,
      }),
  });
  const mutation = useMutation({
    mutationFn: () => api.put(`/apps/${app.id}/owner`, { ownerId }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['apps'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      notifications.show({ title: '应用所有者已转移', message: '授权立即生效', color: 'green' });
      onClose();
    },
    onError: (error) =>
      notifications.show({ title: '转移失败', message: getErrorMessage(error), color: 'red' }),
  });
  const candidates = (usersQuery.data?.items ?? [])
    .filter((user) => !user.disabledAt && user.id !== app.createdById)
    .map((user) => ({ value: user.id, label: `${user.name} · ${user.email}` }));

  return (
    <Modal opened onClose={onClose} title="转移应用所有者" centered size="md">
      <Stack>
        <Text size="sm">
          当前所有者：
          <Text span fw={600}>
            {app.ownerName}
          </Text>
        </Text>
        <Text size="xs" c="dimmed">
          转移后新所有者获得完整管理权限；原所有者仍保留已有的群组授权。只有全局管理员可以执行此操作。
        </Text>
        <Select
          label="新所有者"
          placeholder="输入姓名或邮箱搜索用户"
          data={candidates}
          value={ownerId}
          onChange={setOwnerId}
          searchValue={search}
          onSearchChange={setSearch}
          searchable
          loading={usersQuery.isFetching}
          nothingFoundMessage="没有匹配的可用用户"
        />
        {usersQuery.isError ? (
          <Text size="sm" c="red">
            无法读取用户列表：{getErrorMessage(usersQuery.error)}
          </Text>
        ) : null}
        <Group justify="flex-end" mt="sm">
          <Button variant="subtle" color="gray" onClick={onClose}>
            取消
          </Button>
          <Button
            loading={mutation.isPending}
            disabled={!ownerId || usersQuery.isFetching}
            onClick={() => mutation.mutate()}
          >
            确认转移
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
