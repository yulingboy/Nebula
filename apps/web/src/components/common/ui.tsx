import { useRef, useLayoutEffect, type ComponentProps, type ReactNode } from 'react';
import {
  Modal,
  type ModalProps,
  Pagination,
  ScrollArea,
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
import { useMediaQuery } from '@mantine/hooks';
import { IconAlertCircle, IconInbox, IconRefresh, IconWifiOff } from '@tabler/icons-react';
import { getErrorMessage, isNetworkError } from '@workspace/api-client';

export function PageContainer({
  size = 'wide',
  children,
}: {
  size?: 'compact' | 'wide' | 'fluid';
  children: ReactNode;
}) {
  return (
    <div
      className="ws-page mx-auto flex h-full min-h-0 w-full flex-col overflow-hidden px-5 py-5 md:px-8"
      data-size={size}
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
    <div className="mb-5 flex shrink-0 flex-wrap items-start justify-between gap-4 md:flex-nowrap">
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
    <Center role="status" py={64}>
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
        <ThemeIcon radius="md" size={40} variant="light" color={networkError ? 'orange' : 'red'}>
          {networkError ? <IconWifiOff size={21} /> : <IconAlertCircle size={21} />}
        </ThemeIcon>
        <Stack gap={4} className="min-w-0 flex-1">
          <Title order={3}>{heading}</Title>
          <Text className="[overflow-wrap:anywhere]" size="sm">
            {getErrorMessage(error)}
          </Text>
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
    <Paper role="status" p="xl">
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
        <Paper key={item.label} p="md">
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

// 翻页时回到顶部，同页后台刷新保留阅读位置和横向滚动位置。
function usePageViewport(page?: number) {
  const viewport = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (page !== undefined && viewport.current) viewport.current.scrollTop = 0;
  }, [page]);
  return viewport;
}

/** 可滚动数据区域；页面本身不滚动，滚动只发生在表格/列表容器内。 */
export function ScrollRegion({
  children,
  className = '',
  page,
}: {
  children: ReactNode;
  className?: string;
  page?: number;
}) {
  const viewportRef = usePageViewport(page);
  return (
    <ScrollArea
      viewportRef={viewportRef}
      type="hover"
      scrollbarSize={7}
      scrollbars="y"
      classNames={{ content: 'ws-list-content' }}
      className={`min-h-0 flex-1 ${className}`}
    >
      {children}
    </ScrollArea>
  );
}

/** 表格专用滚动容器：横向与纵向滚动都由表格区域承担，表头在容器内吸顶。 */
export function TableRegion({
  children,
  className = '',
  page,
}: {
  children: ReactNode;
  className?: string;
  page?: number;
}) {
  const viewportRef = usePageViewport(page);
  return (
    <Paper p={0} className={`ws-table-region flex min-h-0 flex-col overflow-hidden ${className}`}>
      <ScrollArea
        viewportRef={viewportRef}
        type="hover"
        scrollbarSize={7}
        className="min-h-0"
        viewportProps={{ role: 'region', 'aria-label': '可滚动数据表格', tabIndex: 0 }}
      >
        {children}
      </ScrollArea>
    </Paper>
  );
}
export function PageToolbar({ children }: { children: ReactNode }) {
  return (
    <Group mb="md" gap="sm" className="ws-toolbar shrink-0">
      {children}
    </Group>
  );
}
export function PagePagination({
  total,
  value,
  onChange,
}: {
  total: number;
  value: number;
  onChange: (page: number) => void;
}) {
  const compact = useMediaQuery('(max-width: 480px)');
  return (
    <Center component="nav" aria-label="分页" mt="sm" className="shrink-0">
      <Pagination
        total={total}
        value={value}
        onChange={onChange}
        size="sm"
        getControlProps={(control) => ({
          'aria-label': { first: '首页', previous: '上一页', next: '下一页', last: '末页' }[
            control
          ],
        })}
        getItemProps={(item) => ({
          'aria-label': '第 ' + item + ' 页',
          'aria-current': item === value ? 'page' : undefined,
        })}
        siblings={compact ? 0 : 1}
        boundaries={compact ? 0 : 1}
      />
    </Center>
  );
}
export function FormModal({
  pending,
  submitLabel,
  compact = false,
  cancelVariant = 'default',
  children,
  onSubmit,
  onClose,
  ...modal
}: Pick<ModalProps, 'opened' | 'onClose' | 'title' | 'size' | 'children'> & {
  pending: boolean;
  submitLabel: string;
  compact?: boolean;
  cancelVariant?: 'default' | 'subtle';
  onSubmit: NonNullable<ComponentProps<'form'>['onSubmit']>;
}) {
  return (
    <Modal
      {...modal}
      onClose={onClose}
      closeButtonProps={{ disabled: pending, 'aria-label': '关闭' }}
      closeOnEscape={!pending}
      closeOnClickOutside={!pending}
    >
      <form
        aria-busy={pending}
        onSubmit={(event) => {
          if (pending) event.preventDefault();
          else onSubmit(event);
        }}
      >
        <Stack gap={compact ? 'sm' : 'md'}>
          {children}
          <Group justify="flex-end" mt={compact ? 'xs' : 'sm'}>
            <Button
              type="button"
              variant={cancelVariant}
              color="gray"
              disabled={pending}
              onClick={onClose}
            >
              取消
            </Button>
            <Button type="submit" loading={pending}>
              {submitLabel}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
