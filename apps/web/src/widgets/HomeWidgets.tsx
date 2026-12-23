import { keys } from '@/app/query-keys';

import { ActionIcon, Button, Group, Paper, Text, ThemeIcon, Title } from '@mantine/core';
import { IconArrowDown, IconArrowUp, IconGripVertical, IconPlus } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { listHomeWidgets } from '@/api';
import { ErrorState, LoadingState } from '@/components/common/ui';
import { useCan } from '@/hooks/use-me';

import type { HomeWidgetItem, HomeWidgetType } from '@/types';
import { getHomeWidgetDefinition } from './definitions';
import { ClockWidget } from './ClockWidget';
import { CalendarWidget } from './CalendarWidget';
import { NoteWidget } from './NoteWidget';
import { QuickLinksWidget } from './QuickLinksWidget';
import { SystemOverviewWidget } from './SystemOverviewWidget';
import { useWidgetLayout } from './use-widget-layout';

function WidgetContent({ widget }: { widget: HomeWidgetItem }) {
  switch (widget.type) {
    case 'clock':
      return <ClockWidget widget={widget} />;
    case 'calendar':
      return <CalendarWidget />;
    case 'note':
      return <NoteWidget widget={widget} />;
    case 'quick-links':
      return <QuickLinksWidget widget={widget} />;
    case 'system-overview':
      return <SystemOverviewWidget />;
    default:
      return <Text size="sm">不支持的小组件类型</Text>;
  }
}

const widgetSpans: Record<HomeWidgetType, string> = {
  clock: 'md:col-span-2 xl:col-span-2',
  calendar: 'md:col-span-2 xl:col-span-4',
  note: 'md:col-span-1 xl:col-span-3',
  'quick-links': 'md:col-span-1 xl:col-span-3',
  'system-overview': 'md:col-span-2 xl:col-span-6',
};

const wideWidgetSpans: Record<HomeWidgetType, string> = {
  clock: 'md:col-span-2 xl:col-span-4',
  calendar: 'md:col-span-2 xl:col-span-6',
  note: 'md:col-span-2 xl:col-span-6',
  'quick-links': 'md:col-span-2 xl:col-span-6',
  'system-overview': 'md:col-span-2 xl:col-span-6',
};

export function HomeWidgetsSection() {
  const can = useCan();
  const canManage = can('settings:update');
  const query = useQuery({ queryKey: keys.widgets, queryFn: listHomeWidgets });
  const {
    widgets,
    layout,
    editing,
    setEditing,
    draggingId,
    setDraggingId,
    dropOn,
    resetLayout,
    moveWidget,
    toggleWide,
  } = useWidgetLayout(query.data?.items ?? []);
  if (query.isPending) return <LoadingState label="正在加载小组件…" />;
  if (query.isError) {
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  }
  if (widgets.length === 0 && !canManage) return null;
  return (
    <section className="mt-7">
      <Group justify="space-between" align="center" mb="sm">
        <Title order={2} fw={600}>
          小组件
        </Title>
        <Group gap="xs">
          {widgets.length > 0 ? (
            <Button
              size="xs"
              variant={editing ? 'filled' : 'default'}
              leftSection={<IconGripVertical size={14} />}
              onClick={() => setEditing((value) => !value)}
            >
              {editing ? '完成布局' : '编辑布局'}
            </Button>
          ) : null}
          {editing ? (
            <Button
              size="xs"
              variant="default"
              onClick={() => {
                resetLayout();
              }}
            >
              恢复默认
            </Button>
          ) : null}
          {canManage ? (
            <Button
              component={Link}
              to="/admin/widgets"
              size="xs"
              variant="default"
              leftSection={<IconPlus size={14} />}
            >
              管理小组件
            </Button>
          ) : null}
        </Group>
      </Group>
      {editing ? (
        <Text size="xs" mb="sm">
          拖动卡片调整顺序，或使用卡片右上角按钮上移、下移和切换宽度。布局按当前账号保存在此浏览器。
        </Text>
      ) : null}
      {widgets.length === 0 ? (
        <Paper withBorder p="md" radius="lg">
          <Group justify="space-between">
            <Text size="sm">还没有配置首页小组件。</Text>
            <Button
              component={Link}
              to="/admin/widgets"
              size="xs"
              leftSection={<IconPlus size={14} />}
            >
              新增小组件
            </Button>
          </Group>
        </Paper>
      ) : (
        <div className="grid grid-flow-row-dense gap-4 md:grid-cols-2 xl:grid-cols-6">
          {widgets.map((widget, index) => {
            const definition = getHomeWidgetDefinition(widget.type);
            const Icon = definition.icon;
            const wide = layout.wide.includes(widget.id);
            return (
              <div
                key={widget.id}
                draggable={editing}
                onDragStart={(event) => {
                  setDraggingId(widget.id);
                  event.dataTransfer.effectAllowed = 'move';
                  event.dataTransfer.setData('text/plain', widget.id);
                }}
                onDragEnd={() => setDraggingId(null)}
                onDragOver={(event) => {
                  if (editing) event.preventDefault();
                }}
                onDrop={(event) => {
                  if (!editing) return;
                  event.preventDefault();
                  const dragged = event.dataTransfer.getData('text/plain') || draggingId;
                  if (!dragged || dragged === widget.id) return;
                  dropOn(dragged, widget.id);
                }}
                className={`${wide ? wideWidgetSpans[widget.type] : widgetSpans[widget.type]} ${
                  editing ? 'cursor-grab' : ''
                } ${draggingId === widget.id ? 'opacity-60' : ''}`}
              >
                <Paper
                  p="lg"
                  radius="lg"
                  withBorder
                  shadow="xs"
                  className="flex h-full min-h-[170px] flex-col"
                >
                  <Group justify="space-between" wrap="nowrap" mb="sm" gap="xs">
                    <Group gap="xs" wrap="nowrap">
                      {editing ? (
                        <IconGripVertical
                          size={15}
                          className="text-[var(--mantine-color-dimmed)]"
                          aria-hidden
                        />
                      ) : null}
                      <ThemeIcon size={28} variant="default" color="brand">
                        <Icon size={16} />
                      </ThemeIcon>
                      <Text fw={600} size="sm">
                        {widget.title || definition.name}
                      </Text>
                    </Group>
                    {editing ? (
                      <Group gap={2} wrap="nowrap">
                        <ActionIcon
                          size="sm"
                          variant="default"
                          color="gray"
                          aria-label={`上移 ${widget.title || definition.name}`}
                          disabled={index === 0}
                          onClick={() => moveWidget(index, -1)}
                        >
                          <IconArrowUp size={14} />
                        </ActionIcon>
                        <ActionIcon
                          size="sm"
                          variant="default"
                          color="gray"
                          aria-label={`下移 ${widget.title || definition.name}`}
                          disabled={index === widgets.length - 1}
                          onClick={() => moveWidget(index, 1)}
                        >
                          <IconArrowDown size={14} />
                        </ActionIcon>
                        <Button size="xs" variant="default" onClick={() => toggleWide(widget.id)}>
                          {wide ? '标准' : '宽屏'}
                        </Button>
                      </Group>
                    ) : null}
                  </Group>
                  <div className="flex min-h-0 flex-1 flex-col">
                    <WidgetContent widget={widget} />
                  </div>
                </Paper>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
