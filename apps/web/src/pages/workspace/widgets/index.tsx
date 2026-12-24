import { keys } from '@/app/query-keys';
import { useState } from 'react';
import {
  ActionIcon,
  Alert,
  Button,
  Group,
  Switch,
  Table,
  Text,
  ThemeIcon,
  Tooltip,
} from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import {
  IconArrowDown,
  IconArrowUp,
  IconInfoCircle,
  IconLayoutGrid,
  IconPencil,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { deleteHomeWidget, listHomeWidgets, updateHomeWidget } from '@/api';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  TableRegion,
} from '@/components/common/ui';
import type { HomeWidgetItem } from '@/types';
import { getHomeWidgetDefinition, quickLinksFromConfig } from '@/widgets/definitions';
import { HomeWidgetFormModal } from './HomeWidgetFormModal';

function widgetSummary(widget: HomeWidgetItem): string {
  switch (widget.type) {
    case 'clock':
      return `${widget.config.format === '12h' ? '12 小时制' : '24 小时制'}${
        widget.config.showSeconds ? ' · 显示秒' : ''
      }`;
    case 'note': {
      const content = typeof widget.config.content === 'string' ? widget.config.content.trim() : '';
      return content ? content.slice(0, 48) : '空便签';
    }
    case 'quick-links':
      return `${quickLinksFromConfig(widget.config).length} 个快捷链接`;
    case 'calendar':
      return '当前月份';
    case 'system-overview':
      return '应用、用户、群组与活跃会话';
    default:
      return '—';
  }
}

export function HomeWidgetsPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<HomeWidgetItem | null | undefined>(undefined);
  const query = useQuery({ queryKey: keys.widgets, queryFn: listHomeWidgets });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: keys.widgets });

  const toggle = useMutation({
    mutationFn: (widget: HomeWidgetItem) =>
      updateHomeWidget(widget.id, { enabled: !widget.enabled }),
    onSuccess: async () => {
      await invalidate();
      notifications.show({ title: '显示状态已更新', message: '首页已同步更新', color: 'green' });
    },
  });
  const reorder = useMutation({
    mutationFn: async (pair: [HomeWidgetItem, HomeWidgetItem]) => {
      await updateHomeWidget(pair[0].id, { sortOrder: pair[1].sortOrder });
      await updateHomeWidget(pair[1].id, { sortOrder: pair[0].sortOrder });
    },
    onSuccess: invalidate,
  });

  const items = query.data?.items ?? [];
  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    reorder.mutate([items[index]!, items[target]!]);
  };
  const remove = (widget: HomeWidgetItem) => {
    modals.openConfirmModal({
      title: '删除小组件',
      centered: true,
      children: (
        <Text size="sm">
          确定删除小组件「{widget.title || getHomeWidgetDefinition(widget.type).name}」吗？
        </Text>
      ),
      labels: { confirm: '删除', cancel: '取消' },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await deleteHomeWidget(widget.id);
          await invalidate();
          notifications.show({ title: '小组件已删除', message: '首页已同步更新', color: 'green' });
        } catch {
          // API 拦截器已统一提示错误。
        }
      },
    });
  };

  return (
    <PageContainer size="wide">
      <PageHeader
        title="小组件管理"
        description="配置首页展示的小组件。关闭显示后保留配置，但不会出现在首页。"
        actions={
          <Button leftSection={<IconPlus size={15} />} onClick={() => setEditing(null)}>
            新增小组件
          </Button>
        }
      />
      <Alert
        variant="light"
        color="gray"
        icon={<IconInfoCircle size={17} />}
        mb="md"
        className="shrink-0"
      >
        <Text size="xs">
          所有登录用户都会看到已启用的小组件；当前支持时钟、日历、便签、快捷链接和系统概览。
        </Text>
      </Alert>
      {query.isPending ? (
        <LoadingState label="正在加载小组件…" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<IconLayoutGrid size={22} />}
          title="还没有小组件"
          description="添加一个小组件，让首页更像你的工作台。"
          action={
            <Button leftSection={<IconPlus size={15} />} onClick={() => setEditing(null)}>
              新增小组件
            </Button>
          }
        />
      ) : (
        <TableRegion>
          <Table miw={820} fz="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>小组件</Table.Th>
                <Table.Th>配置摘要</Table.Th>
                <Table.Th>显示</Table.Th>
                <Table.Th>顺序</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {items.map((widget, index) => {
                const definition = getHomeWidgetDefinition(widget.type);
                const Icon = definition.icon;
                return (
                  <Table.Tr key={widget.id}>
                    <Table.Td>
                      <Group gap="sm" wrap="nowrap">
                        <ThemeIcon radius="md" size={34} variant="light" color="brand">
                          <Icon size={17} />
                        </ThemeIcon>
                        <div>
                          <Text size="sm" fw={500}>
                            {widget.title || definition.name}
                          </Text>
                          <Text size="xs" c="dimmed">
                            {definition.name}
                          </Text>
                        </div>
                      </Group>
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm" c="dimmed">
                        {widgetSummary(widget)}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <Switch
                        checked={widget.enabled}
                        disabled={toggle.isPending}
                        aria-label={`${widget.title || definition.name} 是否在首页显示`}
                        onChange={() => toggle.mutate(widget)}
                      />
                    </Table.Td>
                    <Table.Td>
                      <Group gap={2} wrap="nowrap">
                        <Tooltip.Group openDelay={300}>
                          <Tooltip label="上移">
                            <ActionIcon
                              variant="subtle"
                              color="gray"
                              aria-label="上移"
                              disabled={index === 0 || reorder.isPending}
                              onClick={() => move(index, -1)}
                            >
                              <IconArrowUp size={16} />
                            </ActionIcon>
                          </Tooltip>
                          <Tooltip label="下移">
                            <ActionIcon
                              variant="subtle"
                              color="gray"
                              aria-label="下移"
                              disabled={index === items.length - 1 || reorder.isPending}
                              onClick={() => move(index, 1)}
                            >
                              <IconArrowDown size={16} />
                            </ActionIcon>
                          </Tooltip>
                        </Tooltip.Group>
                      </Group>
                    </Table.Td>
                    <Table.Td>
                      <Group gap={2} wrap="nowrap" justify="flex-end">
                        <Tooltip.Group openDelay={300}>
                          <Tooltip label="编辑">
                            <ActionIcon
                              variant="subtle"
                              color="gray"
                              aria-label={`编辑 ${widget.title || definition.name}`}
                              onClick={() => setEditing(widget)}
                            >
                              <IconPencil size={16} />
                            </ActionIcon>
                          </Tooltip>
                          <Tooltip label="删除">
                            <ActionIcon
                              variant="subtle"
                              color="red"
                              aria-label={`删除 ${widget.title || definition.name}`}
                              onClick={() => remove(widget)}
                            >
                              <IconTrash size={16} />
                            </ActionIcon>
                          </Tooltip>
                        </Tooltip.Group>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                );
              })}
            </Table.Tbody>
          </Table>
        </TableRegion>
      )}
      {editing !== undefined ? (
        <HomeWidgetFormModal editing={editing} onClose={() => setEditing(undefined)} />
      ) : null}
    </PageContainer>
  );
}
