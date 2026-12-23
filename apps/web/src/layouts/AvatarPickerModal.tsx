import { keys } from '@/app/query-keys';
import { useEffect, useState } from 'react';
import {
  Avatar,
  Button,
  Group,
  Modal,
  SimpleGrid,
  Stack,
  Text,
  UnstyledButton,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateMyAvatar } from '@/api';
import { useMe } from '@/hooks/use-me';
import { DEFAULT_AVATARS } from '@/utils/avatar';
import type { MeResponse } from '@/types';

export function AvatarPickerModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const me = useMe();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (!opened) return;
    setSelected(
      me.user.image && DEFAULT_AVATARS.some((avatar) => avatar.path === me.user.image)
        ? me.user.image
        : null,
    );
  }, [me.user.image, opened]);

  const save = useMutation({
    mutationFn: (image: string | null) => updateMyAvatar(image),
    onSuccess: async (result) => {
      queryClient.setQueryData<MeResponse>(keys.me, (current) =>
        current ? { ...current, user: { ...current.user, image: result.image } } : current,
      );
      await queryClient.invalidateQueries({ queryKey: keys.users });
      notifications.show({
        title: result.image ? '头像已更新' : '已恢复默认头像',
        message: result.image ? '新头像已应用到全局' : '将按账号随机选用默认头像',
        color: 'green',
      });
      onClose();
    },
  });

  return (
    <Modal opened={opened} onClose={onClose} title="更换头像" centered size="md">
      <Stack>
        <Text size="sm" c="dimmed">
          选择一个默认头像，或恢复使用按账号随机分配的默认头像。
        </Text>
        <SimpleGrid cols={4} spacing="sm">
          {DEFAULT_AVATARS.map((avatar) => (
            <UnstyledButton
              key={avatar.path}
              aria-label={`选择${avatar.name}头像`}
              aria-pressed={selected === avatar.path}
              onClick={() => setSelected(avatar.path)}
              className={`flex flex-col items-center gap-1 rounded-lg border p-2 transition-colors ${
                selected === avatar.path
                  ? 'border-[var(--mantine-primary-color-filled)] bg-[var(--mantine-primary-color-light)]'
                  : 'border-[var(--mantine-color-default-border)] hover:border-[var(--mantine-primary-color-filled)]'
              }`}
            >
              <Avatar src={avatar.path} alt={avatar.name} size={58} radius="xl" />
              <Text size="xs">{avatar.name}</Text>
            </UnstyledButton>
          ))}
        </SimpleGrid>
        <Text size="xs" c="dimmed">
          保存后头像会应用到顶部栏、用户列表和所有显示当前用户的位置。
        </Text>
        <Group justify="space-between" mt="sm">
          <Button variant="default" disabled={save.isPending} onClick={() => save.mutate(null)}>
            恢复默认头像
          </Button>
          <Group gap="xs">
            <Button variant="default" onClick={onClose}>
              取消
            </Button>
            <Button
              loading={save.isPending}
              disabled={!selected}
              onClick={() => save.mutate(selected)}
            >
              保存头像
            </Button>
          </Group>
        </Group>
      </Stack>
    </Modal>
  );
}
