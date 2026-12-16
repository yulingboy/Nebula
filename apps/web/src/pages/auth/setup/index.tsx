import { useState } from 'react';
import {
  Alert,
  Button,
  Code,
  List,
  PasswordInput,
  Stack,
  Stepper,
  Text,
  TextInput,
  ThemeIcon,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import {
  IconAlertCircle,
  IconCheck,
  IconKey,
  IconLock,
  IconShieldCheck,
} from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { LoadingState } from '@/components/common/ui';
import { api, getErrorMessage } from '@workspace/api-client';
import type { SetupStatusDto } from '@/lib/types';

export function SetupPage() {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState<{ email: string } | null>(null);
  const statusQuery = useQuery({
    queryKey: ['setup-status'],
    queryFn: () => api.get<SetupStatusDto>('/setup/status'),
    staleTime: 0,
  });
  const form = useForm({
    initialValues: {
      token: '',
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
    validate: {
      token: (value) => (value.trim().length >= 16 ? null : '请输入 .env 中 SETUP_TOKEN 的完整值'),
      name: (value) => (value.trim().length >= 2 ? null : '姓名至少需要 2 个字符'),
      email: (value) =>
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? null : '请输入有效的邮箱地址',
      password: (value) => (value.length >= 10 ? null : '密码至少需要 10 个字符'),
      confirmPassword: (value, values) =>
        value === values.password ? null : '两次输入的密码不一致',
    },
  });

  if (statusQuery.isPending) {
    return (
      <AuthLayout title="首次初始化">
        <LoadingState label="正在检查系统初始化状态…" />
      </AuthLayout>
    );
  }
  if (statusQuery.isError) {
    return (
      <AuthLayout title="无法读取初始化状态">
        <Alert color="red" icon={<IconAlertCircle size={18} />}>
          {getErrorMessage(statusQuery.error)}
        </Alert>
        <Button mt="md" variant="light" onClick={() => void statusQuery.refetch()}>
          重试
        </Button>
      </AuthLayout>
    );
  }

  if (completed) {
    return (
      <AuthLayout title="初始化完成" description="管理员账号已创建，现在可以登录 Workspace。">
        <Stack align="center" py="md">
          <ThemeIcon color="green" variant="light" size={52} radius="xl">
            <IconCheck size={28} />
          </ThemeIcon>
          <Text fw={600}>系统已准备好</Text>
          <Text c="dimmed" size="sm" ta="center">
            登录账号：{completed.email}
            <br />
            完成后建议从 `.env` 中移除 SETUP_TOKEN。
          </Text>
          <Button component={Link} to="/login" mt="sm">
            前往登录
          </Button>
        </Stack>
      </AuthLayout>
    );
  }

  if (statusQuery.data.initialized) {
    return (
      <AuthLayout
        title="系统已完成初始化"
        description="初始化入口已关闭，不再接受新的管理员创建请求。"
      >
        <Stack align="center" py="md">
          <ThemeIcon color="green" variant="light" size={48} radius="xl">
            <IconShieldCheck size={26} />
          </ThemeIcon>
          <Text c="dimmed" size="sm" ta="center">
            Workspace 已经存在管理员账号。请使用已有账号登录。
          </Text>
          <Button component={Link} to="/login" mt="sm">
            前往登录
          </Button>
        </Stack>
      </AuthLayout>
    );
  }

  const submit = form.onSubmit(async (values) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await api.post('/setup/initialize', {
        token: values.token.trim(),
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
      });
      setCompleted({ email: values.email.trim().toLowerCase() });
      notifications.show({ title: '初始化成功', message: '管理员账号已创建', color: 'green' });
    } catch (error) {
      setSubmitError(getErrorMessage(error, '初始化失败，请检查令牌与环境变量'));
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <AuthLayout
      title="首次初始化"
      description="创建一个管理员账号，并准备内置系统群组。此入口只能使用一次。"
      footer="初始化完成后，公开注册与初始化入口都会关闭。"
    >
      <Stepper active={0} size="xs" mb="lg" iconSize={22}>
        <Stepper.Step label="安全校验" icon={<IconKey size={14} />} />
        <Stepper.Step label="创建管理员" icon={<IconLock size={14} />} />
      </Stepper>
      <Alert variant="light" color="gray" icon={<IconKey size={17} />} mb="md">
        <Text size="xs">
          从本机 <Code>.env</Code> 复制 <Code>SETUP_TOKEN</Code>{' '}
          填入下方。初始化完成后可从环境文件中移除它。
        </Text>
      </Alert>
      <form onSubmit={submit}>
        <Stack gap="sm">
          {submitError ? (
            <Alert color="red" variant="light" icon={<IconAlertCircle size={17} />}>
              {submitError}
            </Alert>
          ) : null}
          <PasswordInput
            label="初始化令牌"
            placeholder="SETUP_TOKEN"
            required
            {...form.getInputProps('token')}
          />
          <TextInput
            label="管理员姓名"
            placeholder="例如：系统管理员"
            required
            {...form.getInputProps('name')}
          />
          <TextInput
            label="管理员邮箱"
            placeholder="admin@example.com"
            autoComplete="email"
            required
            {...form.getInputProps('email')}
          />
          <PasswordInput
            label="管理员密码"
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
            创建管理员并完成初始化
          </Button>
        </Stack>
      </form>
      <List size="xs" spacing={4} mt="md" c="dimmed">
        <List.Item>密码不会以明文保存；Better Auth 使用安全哈希。</List.Item>
        <List.Item>首个管理员自动加入 Administrators 群组。</List.Item>
        <List.Item>不要在生产环境使用示例密码。</List.Item>
      </List>
    </AuthLayout>
  );
}
