import { keys } from '@/app/query-keys';
import { useEffect, useState } from 'react';
import { ActionIcon, Button, Group, Paper, Text, ThemeIcon, Title } from '@mantine/core';
import {
  IconArrowDown,
  IconArrowUp,
  IconArrowUpRight,
  IconGripVertical,
  IconLink,
  IconPlus,
} from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { getDashboard, listHomeWidgets } from '@/api';
import { ErrorState, LoadingState } from '@/components/common/ui';
import { useCan, useMe } from '@/hooks/use-me';
import { safeExternalUrl } from '@/utils/format';
import type { DashboardResponse, HomeWidgetItem, HomeWidgetType } from '@/types';
import { getHomeWidgetDefinition, quickLinksFromConfig } from './definitions';

const statLabels: Record<string, string> = {
  apps: '应用',
  users: '用户',
  groups: '群组',
  activeSessions: '活跃会话',
};

function ClockWidget({ widget }: { widget: HomeWidgetItem }) {
  const format = widget.config.format === '12h' ? '12h' : '24h';
  const showSeconds = widget.config.showSeconds === true;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), showSeconds ? 1000 : 30_000);
    return () => window.clearInterval(timer);
  }, [showSeconds]);
  const time = new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: showSeconds ? '2-digit' : undefined,
    hour12: format === '12h',
  }).format(now);
  const date = new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(now);
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <Text fw={700} fz={38} lh={1.15} className="tabular-nums">
        {time}
      </Text>
      <Text size="sm" c="dimmed" mt="xs">
        {date}
      </Text>
    </div>
  );
}

function CalendarWidget() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDay = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: Array<number | null> = Array.from({ length: firstDay }, () => null);
  for (let day = 1; day <= days; day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  const weekdays = ['一', '二', '三', '四', '五', '六', '日'];
  return (
    <div>
      <Text size="sm" fw={600} mb="xs">
        {year}年{month + 1}月
      </Text>
      <div className="grid grid-cols-7 gap-1 text-center">
        {weekdays.map((weekday) => (
          <Text key={weekday} size="xs" c="dimmed" py={4}>
            {weekday}
          </Text>
        ))}
        {cells.map((day, index) => (
          <div key={`${index}-${day ?? 'empty'}`} className="flex h-7 items-center justify-center">
            {day === null ? null : (
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs ${
                  day === now.getDate()
                    ? 'bg-[var(--mantine-primary-color-filled)] font-semibold text-white'
                    : ''
                }`}
              >
                {day}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function NoteWidget({ widget }: { widget: HomeWidgetItem }) {
  const content = typeof widget.config.content === 'string' ? widget.config.content.trim() : '';
  return (
    <Text size="sm" className="whitespace-pre-wrap">
      {content || '还没有填写内容'}
    </Text>
  );
}

function QuickLinksWidget({ widget }: { widget: HomeWidgetItem }) {
  const links = quickLinksFromConfig(widget.config);
  if (links.length === 0) {
    return (
      <Group gap="xs" className="text-[var(--mantine-color-dimmed)]">
        <IconLink size={15} />
        <Text size="sm">还没有添加快捷链接</Text>
      </Group>
    );
  }
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {links.flatMap((link) => {
        const href = safeExternalUrl(link.url);
        if (!href) return [];
        return (
          <a
            key={`${link.label}-${link.url}`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-md border border-[var(--mantine-color-default-border)] px-3 py-2 text-sm text-[var(--mantine-color-text)] no-underline hover:border-[var(--mantine-primary-color-filled)]"
          >
            <Text size="sm" truncate className="min-w-0 flex-1">
              {link.label}
            </Text>
            <IconArrowUpRight size={14} aria-hidden />
          </a>
        );
      })}
    </div>
  );
}

function SystemOverviewWidget() {
  const query = useQuery({ queryKey: keys.dashboard, queryFn: getDashboard });
  if (query.isPending) return <Text size="sm">正在读取…</Text>;
  if (query.isError)
    return (
      <Text size="sm" c="red">
        概览暂时不可用
      </Text>
    );
  const stats: DashboardResponse['stats'] = query.data.stats;
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
      {Object.entries(statLabels).map(([key, label]) => (
        <div
          key={key}
          className="rounded-md border border-[var(--mantine-color-default-border)] p-3"
        >
          <Text size="xs" c="dimmed">
            {label}
          </Text>
          <Text fw={600} size="lg" mt={2}>
            {stats[key] ?? '—'}
          </Text>
        </div>
      ))}
    </div>
  );
}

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
  const me = useMe();
  const canManage = can('settings:update');
  const query = useQuery({ queryKey: keys.widgets, queryFn: listHomeWidgets });
  const layoutStorageKey = `workspace-home-widget-layout:${me.user.id}`;
  const [editing, setEditing] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [layout, setLayout] = useState<{ order: string[]; wide: string[] }>(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(layoutStorageKey) ?? '{}') as {
        order?: unknown;
        wide?: unknown;
      };
      return {
        order: Array.isArray(saved.order)
          ? saved.order.filter((item): item is string => typeof item === 'string')
          : [],
        wide: Array.isArray(saved.wide)
          ? saved.wide.filter((item): item is string => typeof item === 'string')
          : [],
      };
    } catch {
      return { order: [], wide: [] };
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(layoutStorageKey, JSON.stringify(layout));
    } catch {
      // 存储不可用时仅保留当前会话的布局。
    }
  }, [layout, layoutStorageKey]);

  if (query.isPending) return <LoadingState label="正在加载小组件…" />;
  if (query.isError) {
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  }
  const widgets = [...(query.data?.items.filter((widget) => widget.enabled) ?? [])].sort((a, b) => {
    const aIndex = layout.order.indexOf(a.id);
    const bIndex = layout.order.indexOf(b.id);
    if (aIndex === -1 && bIndex === -1) return 0;
    if (aIndex === -1) return 1;
    if (bIndex === -1) return -1;
    return aIndex - bIndex;
  });
  const setOrder = (order: string[]) => setLayout((current) => ({ ...current, order }));
  const moveWidget = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= widgets.length) return;
    const order = widgets.map((widget) => widget.id);
    [order[index], order[target]] = [order[target]!, order[index]!];
    setOrder(order);
  };
  const toggleWide = (id: string) => {
    setLayout((current) => ({
      ...current,
      wide: current.wide.includes(id)
        ? current.wide.filter((item) => item !== id)
        : [...current.wide, id],
    }));
  };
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
                setLayout({ order: [], wide: [] });
                setDraggingId(null);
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
        <Text size="xs" c="dimmed" mb="sm">
          拖动卡片调整顺序，或使用卡片右上角按钮上移、下移和切换宽度。布局按当前账号保存在此浏览器。
        </Text>
      ) : null}
      {widgets.length === 0 ? (
        <Paper withBorder p="md" radius="lg">
          <Group justify="space-between" wrap="wrap">
            <Text size="sm" c="dimmed">
              还没有配置首页小组件。
            </Text>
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
                  const order = widgets.map((item) => item.id);
                  const from = order.indexOf(dragged);
                  const to = order.indexOf(widget.id);
                  if (from < 0 || to < 0) return;
                  const [moved] = order.splice(from, 1);
                  order.splice(to, 0, moved!);
                  setOrder(order);
                  setDraggingId(null);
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
                      <ThemeIcon size={28} radius="md" variant="light" color="brand">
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
                          variant="subtle"
                          color="gray"
                          aria-label={`上移 ${widget.title || definition.name}`}
                          disabled={index === 0}
                          onClick={() => moveWidget(index, -1)}
                        >
                          <IconArrowUp size={14} />
                        </ActionIcon>
                        <ActionIcon
                          size="sm"
                          variant="subtle"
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
