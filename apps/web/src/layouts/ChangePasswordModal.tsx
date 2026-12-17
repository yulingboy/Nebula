import { useState } from 'react';
import { Button, Group, Modal, PasswordInput, Stack, Text } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { authClient } from '@/app/auth-client';

export function ChangePasswordModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const form = useForm({
    initialValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
    validate: {
      currentPassword: (value) => (value.length > 0 ? null : '请输入当前密码'),
      newPassword: (value) => (value.length >= 10 ? null : '新密码至少需要 10 个字符'),
      confirmPassword: (value, values) =>
        value === values.newPassword ? null : '两次输入的新密码不一致',
    },
  });
  const closeModal = () => {
    form.reset();
    setError(null);
    onClose();
  };
  const submit = form.onSubmit(async (values) => {
    setSaving(true);
    setError(null);
    try {
      const result = await authClient.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
        revokeOtherSessions: true,
      });
      if (result.error) {
        setError(result.error.message ?? '修改密码失败');
        return;
      }
      form.reset();
      notifications.show({
        title: '密码已修改',
        message: '其他设备上的会话已失效',
        color: 'green',
      });
      closeModal();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '修改密码失败');
    } finally {
      setSaving(false);
    }
  });
  return (
    <Modal opened={opened} onClose={closeModal} title="修改密码" centered>
      <Text size="sm" c="dimmed" mb="md">
        请使用至少 10 个字符的强密码。修改后其他设备会话会被撤销。
      </Text>
      <form onSubmit={submit}>
        <Stack gap="sm">
          {error ? (
            <Text size="sm" c="red">
              {error}
            </Text>
          ) : null}
          <PasswordInput
            label="当前密码"
            autoComplete="current-password"
            required
            {...form.getInputProps('currentPassword')}
          />
          <PasswordInput
            label="新密码"
            autoComplete="new-password"
            required
            {...form.getInputProps('newPassword')}
          />
          <PasswordInput
            label="确认新密码"
            autoComplete="new-password"
            required
            {...form.getInputProps('confirmPassword')}
          />
          <Group justify="flex-end" mt="xs">
            <Button variant="subtle" color="gray" onClick={closeModal}>
              取消
            </Button>
            <Button type="submit" loading={saving}>
              修改密码
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
