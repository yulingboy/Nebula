import { useState } from 'react';
import {
  Alert,
  Button,
  Group,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconAlertCircle, IconCheck } from '@tabler/icons-react';
import { Link, useParams } from '@tanstack/react-router';
import { AuthLayout } from '@/components/AuthLayout';
import { api, getErrorMessage } from '@/lib/api-client';

export function AcceptInvitePage() {
  const { token } = useParams({ strict: false }) as { token: string };
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [acceptedEmail, setAcceptedEmail] = useState<string | null>(null);
  const form = useForm({
    initialValues: { name: '', password: '', confirmPassword: '' },
    validate: {
      name: (value) => (value.trim().length >= 2 ? null : '姓名至少需要 2 个字符'),
      password: (value) => (value.length >= 10 ? null : '密码至少需要 10 个字符'),
      confirmPassword: (value, values) =>
        value === values.password ? null : '两次输入的密码不一致',
    },
  });

  if (acceptedEmail) {
    return (
      <AuthLayout title="账号已创建" description="邀请已使用，现在可以使用你的邮箱和密码登录。">
        <Stack align="center">
          <ThemeIcon size={52} radius="xl" color="green" variant="light">
            <IconCheck size={28} />
          </ThemeIcon>
          <Text fw={600}>{acceptedEmail}</Text>
          <Text c="dimmed" size="sm" ta="center">
            管理员分配的群组权限已生效。
          </Text>
          <Link to="/login">
            <Button>前往登录</Button>
          </Link>
        </Stack>
      </AuthLayout>
    );
  }

  const submit = form.onSubmit(async (values) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await api.post<{ email: string }>('/invitations/accept', {
        token,
        name: values.name.trim(),
        password: values.password,
      });
      setAcceptedEmail(result.email);
    } catch (error) {
      setSubmitError(getErrorMessage(error, '邀请无效或已过期'));
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <AuthLayout
      title="接受邀请"
      description="设置你的姓名和密码，完成后即可登录 Workspace。"
      footer="邀请具有有效期且仅可使用一次。"
    >
      <form onSubmit={submit}>
        <Stack gap="sm">
          {submitError ? (
            <Alert color="red" variant="light" icon={<IconAlertCircle size={17} />}>
              {submitError}
            </Alert>
          ) : null}
          <TextInput
            label="你的姓名"
            placeholder="显示给其他成员的名字"
            required
            {...form.getInputProps('name')}
          />
          <PasswordInput
            label="设置密码"
            placeholder="至少 10 个字符"
            autoComplete="new-password"
            required
            {...form.getInputProps('password')}
          />
          <PasswordInput
            label="确认密码"
            placeholder="再次输入密码"
            autoComplete="new-password"
            required
            {...form.getInputProps('confirmPassword')}
          />
          <Button type="submit" mt="xs" loading={submitting} fullWidth>
            创建我的账号
          </Button>
        </Stack>
      </form>
      <Group justify="center" mt="md">
        <Link to="/login">
          <Text size="xs" c="dimmed" td="underline">
            已有账号？返回登录
          </Text>
        </Link>
      </Group>
    </AuthLayout>
  );
}
