import { invalidateApps } from '@/app/query-client';
import { Button, Group, Modal, PasswordInput, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createUser, updateUser } from '@/api';
import { useMe } from '@/hooks/use-me';
import type { UserItem } from '@/types';

type UserFormValues = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
};

export function UserFormModal({
  editing,
  onClose,
  onSaved,
}: {
  editing: UserItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const minimum = useMe().minimumPasswordLength ?? 10;
  const form = useForm<UserFormValues>({
    initialValues: {
      name: editing?.name ?? '',
      email: editing?.email ?? '',
      password: '',
      confirmPassword: '',
    },
    validate: {
      name: (value) => (value.trim().length >= 2 ? null : '姓名至少需要 2 个字符'),
      email: (value) => {
        if (editing) return null;
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? null : '请输入有效的邮箱地址';
      },
      password: (value) => {
        if (editing) return null;
        return Array.from(value).length >= minimum && value.length <= 128
          ? null
          : `初始密码长度需为 ${minimum}–128 个字符`;
      },
      confirmPassword: (value, values) => {
        if (editing) return null;
        return value === values.password ? null : '两次输入的密码不一致';
      },
    },
  });
  const mutation = useMutation({
    mutationFn: async (values: UserFormValues) => {
      if (editing) {
        await updateUser(editing.id, { name: values.name.trim() });
        return;
      }
      await createUser({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
      });
    },
    onSuccess: async () => {
      await Promise.all([
        invalidateApps(queryClient),
        queryClient.invalidateQueries({ queryKey: ['users'] }),
        queryClient.invalidateQueries({ queryKey: ['groups'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['me'] }),
      ]);
      notifications.show({
        title: editing ? '用户已更新' : '用户已创建',
        message: editing ? '资料已保存' : '新用户已加入 Members 群组，可以立即登录',
        color: 'green',
      });
      onSaved();
    },
  });

  return (
    <Modal
      opened
      onClose={onClose}
      title={editing ? '编辑用户资料' : '新建用户'}
      centered
      size="md"
    >
      <form onSubmit={form.onSubmit((values) => mutation.mutate(values))}>
        <Stack>
          <TextInput
            label="姓名"
            placeholder="例如：张三"
            required
            {...form.getInputProps('name')}
          />
          {editing ? (
            <TextInput
              label="登录邮箱"
              value={editing.email}
              description="登录邮箱创建后不可修改"
              disabled
            />
          ) : (
            <>
              <TextInput
                label="登录邮箱"
                type="email"
                placeholder="user@example.com"
                required
                {...form.getInputProps('email')}
              />
              <PasswordInput
                label="初始密码"
                description={`至少 ${minimum} 个字符，建议用户首次登录后修改`}
                required
                autoComplete="new-password"
                {...form.getInputProps('password')}
              />
              <PasswordInput
                label="确认密码"
                required
                autoComplete="new-password"
                {...form.getInputProps('confirmPassword')}
              />
              <Text size="xs" c="dimmed">
                新用户会自动加入 Members 群组，可在群组管理中调整为其他群组成员。
              </Text>
            </>
          )}
          <Group justify="flex-end" mt="sm">
            <Button variant="subtle" color="gray" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              {editing ? '保存修改' : '创建用户'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
