import { useEffect, useState } from 'react';
import { Button, Group, Paper, Text, ThemeIcon, Title } from '@mantine/core';
import { IconArrowUpRight, IconLink, IconPlus } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { getDashboard, listHomeWidgets } from '@/api';
import { ErrorState, LoadingState } from '@/components/common/ui';
import { useCan } from '@/hooks/use-me';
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
  const query = useQuery({ queryKey: ['dashboard'], queryFn: getDashboard });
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

export function HomeWidgetsSection() {
  const can = useCan();
  const canManage = can('settings:update');
  const query = useQuery({ queryKey: ['home-widgets'], queryFn: listHomeWidgets });
  if (query.isPending) return <LoadingState label="正在加载小组件…" />;
  if (query.isError) {
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  }
  const widgets = query.data?.items.filter((widget) => widget.enabled) ?? [];
  if (widgets.length === 0 && !canManage) return null;
  return (
    <section className="mt-7">
      <Group justify="space-between" align="center" mb="sm">
        <Title order={2} fw={600}>
          小组件
        </Title>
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
          {widgets.map((widget) => {
            const definition = getHomeWidgetDefinition(widget.type);
            const Icon = definition.icon;
            return (
              <Paper
                key={widget.id}
                p="lg"
                radius="lg"
                withBorder
                shadow="xs"
                className={`flex min-h-[170px] flex-col ${widgetSpans[widget.type]}`}
              >
                <Group gap="xs" mb="sm">
                  <ThemeIcon size={28} radius="md" variant="light" color="brand">
                    <Icon size={16} />
                  </ThemeIcon>
                  <Text fw={600} size="sm">
                    {widget.title || definition.name}
                  </Text>
                </Group>
                <div className="flex min-h-0 flex-1 flex-col">
                  <WidgetContent widget={widget} />
                </div>
              </Paper>
            );
          })}
        </div>
      )}
    </section>
  );
}
