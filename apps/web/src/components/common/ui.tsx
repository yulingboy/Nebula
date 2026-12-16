import type { ReactNode } from 'react';
import {
  Button,
  Center,
  Group,
  Loader,
  Paper,
  ScrollArea,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { IconAlertCircle, IconInbox, IconRefresh, IconWifiOff } from '@tabler/icons-react';
import { getErrorMessage, isNetworkError } from '@/lib/api-client';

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
      className="ws-page mx-auto flex h-full min-h-0 w-full flex-col overflow-hidden px-5 py-5 md:px-8"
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
    <div className="mb-5 flex shrink-0 flex-wrap items-start justify-between gap-4">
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
    <Group justify="space-between" mb="sm" mt="lg" className="shrink-0">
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
  title,
}: {
  error: unknown;
  onRetry?: () => void;
  title?: string;
}) {
  const networkError = isNetworkError(error);
  const heading = title ?? (networkError ? '无法连接到服务器' : '加载失败');

  return (
    <Paper p="lg" maw={720} role="alert" aria-live="assertive">
      <Group wrap="nowrap" align="flex-start" gap="md">
        <ThemeIcon size={40} radius="md" variant="light" color={networkError ? 'orange' : 'red'}>
          {networkError ? <IconWifiOff size={21} /> : <IconAlertCircle size={21} />}
        </ThemeIcon>
        <Stack gap={4} className="min-w-0 flex-1">
          <Title order={3}>{heading}</Title>
          <Text size="sm">{getErrorMessage(error)}</Text>
          {onRetry ? (
            <Group mt="sm">
              <Button
                size="sm"
                variant="default"
                leftSection={<IconRefresh size={14} />}
                onClick={onRetry}
              >
                重试
              </Button>
            </Group>
          ) : null}
        </Stack>
      </Group>
    </Paper>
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
    <div className="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-4">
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

/** 可滚动数据区域；页面本身不滚动，滚动只发生在表格/列表容器内。 */
export function ScrollRegion({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`min-h-0 flex-1 overflow-auto ${className}`}>{children}</div>;
}

/** 表格专用滚动容器：横向与纵向滚动都由表格区域承担，表头在容器内吸顶。 */
export function TableRegion({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <Paper p={0} className={`flex min-h-0 flex-1 flex-col overflow-auto ${className}`}>
      <ScrollArea
        className="min-h-0 flex-1"
        classNames={{ viewport: 'ws-table-region', scrollbar: 'ws-table-scrollbar' }}
        scrollbarSize={8}
        scrollbars="xy"
        type="always"
        viewportProps={{
          role: 'region',
          'aria-label': '可滚动数据表格',
          tabIndex: 0,
        }}
      >
        {children}
      </ScrollArea>
    </Paper>
  );
}
