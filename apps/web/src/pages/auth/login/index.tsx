import { keys } from '@/app/query-keys';
import { useEffect, useState } from 'react';
import { Alert, Button, Group, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle, IconLogin2, IconMarkdown } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { AuthLayout } from '@/layouts/AuthLayout';
import { LoadingState } from '@/components/common/ui';
import { getErrorMessage } from '@workspace/api-client';
import { getSetupStatus } from '@/api';
import { authClient } from '@/app/auth-client';
import { safeInternalRedirect } from '@/utils/format';

function normalizeAccount(value: string): string {
  const account = value.trim().toLowerCase();
  return account.includes('@') ? account : `${account}@workspace.local`;
}

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = safeInternalRedirect(searchParams.get('redirect'));
  const forceReauth = searchParams.get('reauth') === '1';
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const setupQuery = useQuery({
    queryKey: keys.setup,
    queryFn: getSetupStatus,
    staleTime: 0,
  });
  const session = authClient.useSession();
  const form = useForm({
    initialValues: { email: '', password: '' },
    validate: {
      email: (value) => {
        if (!value.trim()) return '请输入账号或邮箱';
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeAccount(value))
          ? null
          : '请输入有效的账号或邮箱';
      },
      password: (value) => (value.length > 0 ? null : '请输入密码'),
    },
  });

  useEffect(() => {
    if (!forceReauth && session.data?.user) void navigate(redirectTarget, { replace: true });
  }, [forceReauth, navigate, redirectTarget, session.data]);

  if (setupQuery.isPending) {
    return (
      <AuthLayout title="欢迎回来">
        <LoadingState label="正在检查系统状态…" />
      </AuthLayout>
    );
  }
  if (setupQuery.isError) {
    return (
      <AuthLayout title="无法连接服务">
        <Alert color="red" icon={<IconAlertCircle size={18} />}>
          {getErrorMessage(setupQuery.error, '无法读取初始化状态')}
        </Alert>
        <Button mt="md" variant="light" onClick={() => void setupQuery.refetch()}>
          重试
        </Button>
      </AuthLayout>
    );
  }
  if (!setupQuery.data.initialized) {
    return <Navigate to="/setup" replace />;
  }

  const submit = form.onSubmit(async (values) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await authClient.signIn.email({
        email: normalizeAccount(values.email),
        password: values.password,
        rememberMe: true,
      });
      if (result.error) {
        setSubmitError(
          result.error.message === 'Invalid email or password'
            ? '账号或密码不正确'
            : (result.error.message ?? '账号或密码不正确'),
        );
        return;
      }
      notifications.show({ title: '登录成功', message: '正在进入 Workspace', color: 'green' });
      await navigate(redirectTarget, { replace: true });
    } catch (error) {
      setSubmitError(getErrorMessage(error, '登录失败，请稍后重试'));
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <AuthLayout
      title={`登录 ${setupQuery.data.siteName}`}
      description="使用管理员创建的账号或邮箱登录；公开注册默认关闭。"
      footer={
        <Group justify="center" gap={4}>
          <IconMarkdown size={13} />
          <span>没有账号？请联系管理员。</span>
        </Group>
      }
    >
      <form onSubmit={submit}>
        <Stack>
          {submitError ? (
            <Alert color="red" variant="light" icon={<IconAlertCircle size={17} />}>
              {submitError}
            </Alert>
          ) : null}
          <TextInput
            label="账号 / 邮箱"
            placeholder="admin 或 you@example.com"
            autoComplete="username"
            autoFocus
            required
            {...form.getInputProps('email')}
          />
          <TextInput
            label="密码"
            type="password"
            placeholder="输入密码"
            autoComplete="current-password"
            required
            {...form.getInputProps('password')}
          />
          <Button
            type="submit"
            mt="sm"
            loading={submitting}
            leftSection={<IconLogin2 size={17} />}
            fullWidth
          >
            登录
          </Button>
        </Stack>
      </form>
      {setupQuery.data.loginNotice && (
        <Text size="xs" ta="center" mt="md">
          {setupQuery.data.loginNotice}
        </Text>
      )}
    </AuthLayout>
  );
}
