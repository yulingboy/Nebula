import { keys } from '@/app/query-keys';
import { invalidateApps } from '@/app/query-client';
import { useState } from 'react';
import { Button, Group, Modal, Select, Stack, Text } from '@mantine/core';
import { useRemoteOptions } from '@/hooks/use-remote-options';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage } from '@workspace/api-client';
import { userOptions, transferAppOwner } from '@/api';
import type { AppItem } from '@/types';

export function AppOwnerModal({ app, onClose }: { app: AppItem; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [owner, setOwner] = useState<{ value: string; label: string } | null>(null);
  const ownerId = owner?.value;
  const users = useRemoteOptions([...keys.users, 'active'], true, (params, signal) =>
    userOptions({ ...params, status: 'active' }, signal),
  );
  const usersQuery = users.query;
  const mutation = useMutation({
    mutationFn: () => transferAppOwner(app.id, ownerId ?? ''),
    onSuccess: async () => {
      await invalidateApps(queryClient);
      notifications.show({ title: '应用所有者已转移', message: '授权立即生效', color: 'green' });
      onClose();
    },
  });
  const candidates = users.items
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
        <Text size="xs">
          转移后新所有者获得完整管理权限；原所有者仍保留已有的群组授权。只有全局管理员可以执行此操作。
        </Text>
        <Select
          label="新所有者"
          placeholder="输入姓名或邮箱搜索用户"
          data={
            owner && !candidates.some((item) => item.value === owner.value)
              ? [owner, ...candidates]
              : candidates
          }
          value={ownerId ?? null}
          onChange={(_, option) => setOwner(option)}
          {...users.options}
          onDropdownClose={users.reset}
          searchable
          nothingFoundMessage="没有匹配的可用用户"
        />
        {usersQuery.isError ? (
          <Text size="sm" c="red">
            无法读取用户列表：{getErrorMessage(usersQuery.error)}
          </Text>
        ) : null}
        <Group justify="flex-end" mt="sm">
          <Button variant="default" color="gray" onClick={onClose}>
            取消
          </Button>
          <Button
            loading={mutation.isPending}
            disabled={!ownerId}
            onClick={() => mutation.mutate()}
          >
            确认转移
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
