import type { ReactNode } from 'react';
import {
  Alert,
  Button,
  Center,
  Group,
  Loader,
  Paper,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { IconAlertCircle, IconInbox, IconRefresh } from '@tabler/icons-react';
import { getErrorMessage } from '@/lib/api-client';

const widths = { compact: 800, wide: 1280 } as const;

export function PageContainer({
  size = 'wide',
  children,
}: {
  size?: keyof typeof widths | 'fluid';
  children: ReactNode;
}) {
  return (
    <div
      className="mx-auto w-full px-5 py-6 md:px-8"
      style={{ maxWidth: size === 'fluid' ? 'none' : widths[size] }}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <Title order={1}>{title}</Title>
        {description ? (
          <Text c="dimmed" mt={6} size="sm" className="max-w-3xl">
            {description}
          </Text>
        ) : null}
      </div>
      {actions ? <Group gap="xs">{actions}</Group> : null}
    </div>
  );
}

export function SectionTitle({ title, extra }: { title: string; extra?: ReactNode }) {
  return (
    <Group justify="space-between" mb="sm" mt="xl">
      <Title order={3}>{title}</Title>
      {extra}
    </Group>
  );
}

export function LoadingState({ label = '加载中…' }: { label?: string }) {
  return (
    <Center py={64}>
      <Stack align="center" gap="sm">
        <Loader size="sm" />
        <Text c="dimmed" size="sm">
          {label}
        </Text>
      </Stack>
    </Center>
  );
}

export function ErrorState({
  error,
  onRetry,
  title = '加载失败',
}: {
  error: unknown;
  onRetry?: () => void;
  title?: string;
}) {
  return (
    <Alert color="red" variant="light" title={title} icon={<IconAlertCircle size={18} />}>
      <Text size="sm">{getErrorMessage(error)}</Text>
      {onRetry ? (
        <Button
          mt="sm"
          size="xs"
          variant="light"
          color="red"
          leftSection={<IconRefresh size={14} />}
          onClick={onRetry}
        >
          重试
        </Button>
      ) : null}
    </Alert>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <Paper p="xl" radius="md">
      <Center py="md">
        <Stack align="center" gap="xs" maw={420}>
          <ThemeIcon variant="light" size={44} radius="xl" color="gray">
            {icon ?? <IconInbox size={22} />}
          </ThemeIcon>
          <Text fw={600}>{title}</Text>
          {description ? (
            <Text c="dimmed" size="sm" ta="center">
              {description}
            </Text>
          ) : null}
          {action ? <div className="mt-2">{action}</div> : null}
        </Stack>
      </Center>
    </Paper>
  );
}

export function InlineStats({ items }: { items: Array<{ label: string; value: ReactNode }> }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {items.map((item) => (
        <Paper key={item.label} p="md" radius="md">
          <Text size="xs" c="dimmed">
            {item.label}
          </Text>
          <Text fw={600} size="xl" mt={4}>
            {item.value}
          </Text>
        </Paper>
      ))}
    </div>
  );
}
