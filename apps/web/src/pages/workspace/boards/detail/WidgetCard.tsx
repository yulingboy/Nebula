import type { ComponentType } from 'react';
import { ActionIcon, Group, Menu, Paper, Text, ThemeIcon } from '@mantine/core';
import {
  IconApps,
  IconCalendar,
  IconClock,
  IconDots,
  IconMarkdown,
  IconPencil,
  IconTrash,
  IconTypography,
} from '@tabler/icons-react';
import { getWidgetDefinition } from '@workspace/widgets';
import { WidgetRenderer } from '@/components/widgets/WidgetRenderer';
import type { AppItem, WidgetInstanceDto } from '@/lib/types';

const widgetIcons: Record<string, ComponentType<{ size?: number }>> = {
  'app-link': IconApps,
  clock: IconClock,
  date: IconCalendar,
  text: IconTypography,
  markdown: IconMarkdown,
};

export function WidgetCard({
  widget,
  apps,
  editable,
  onEdit,
  onDelete,
}: {
  widget: WidgetInstanceDto;
  apps: AppItem[];
  editable: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const definition = getWidgetDefinition(widget.type);
  const Icon = widgetIcons[widget.type] ?? IconApps;
  return (
    <Paper className="ws-widget-card flex h-full flex-col" p={0}>
      <div
        className={`widget-drag-handle flex items-center justify-between gap-2 px-3 py-2 ${
          editable ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
        style={{ borderBottom: '1px solid var(--ws-border)' }}
      >
        <Group gap={7} wrap="nowrap" className="min-w-0">
          <ThemeIcon size={22} radius="sm" variant="light" color="gray">
            <Icon size={14} />
          </ThemeIcon>
          <Text size="xs" fw={600} c="dimmed" truncate>
            {definition?.name ?? widget.type}
          </Text>
        </Group>
        {editable ? (
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <ActionIcon variant="subtle" color="gray" size="sm" aria-label="组件操作">
                <IconDots size={15} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item leftSection={<IconPencil size={14} />} onClick={onEdit}>
                编辑配置
              </Menu.Item>
              <Menu.Item color="red" leftSection={<IconTrash size={14} />} onClick={onDelete}>
                移除组件
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        ) : null}
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        <WidgetRenderer widget={widget} apps={apps} />
      </div>
    </Paper>
  );
}
