import type { ComponentType } from 'react';
import {
  IconActivity,
  IconCalendarMonth,
  IconClock,
  IconLink,
  IconNote,
} from '@tabler/icons-react';
import type { HomeWidgetType } from '@/types';

export interface HomeWidgetDefinition {
  type: HomeWidgetType;
  name: string;
  description: string;
  icon: ComponentType<{ size?: number; className?: string }>;
}

export const HOME_WIDGET_DEFINITIONS: HomeWidgetDefinition[] = [
  {
    type: 'clock',
    name: '时钟',
    description: '显示当前时间与日期',
    icon: IconClock,
  },
  {
    type: 'calendar',
    name: '日历',
    description: '显示当前月份的日历',
    icon: IconCalendarMonth,
  },
  {
    type: 'note',
    name: '便签',
    description: '显示一段可编辑的纯文本说明',
    icon: IconNote,
  },
  {
    type: 'quick-links',
    name: '快捷链接',
    description: '展示一组常用外部链接',
    icon: IconLink,
  },
  {
    type: 'system-overview',
    name: '系统概览',
    description: '显示应用、用户、群组与活跃会话数量',
    icon: IconActivity,
  },
];

export function getHomeWidgetDefinition(type: HomeWidgetType): HomeWidgetDefinition {
  return HOME_WIDGET_DEFINITIONS.find((definition) => definition.type === type)!;
}

export function defaultHomeWidgetConfig(type: HomeWidgetType): Record<string, unknown> {
  if (type === 'clock') return { format: '24h', showSeconds: false };
  if (type === 'note') return { content: '' };
  if (type === 'quick-links') return { links: [] };
  return {};
}

export interface QuickLink {
  label: string;
  url: string;
}

export function quickLinksFromConfig(config: Record<string, unknown>): QuickLink[] {
  const links = config.links;
  if (!Array.isArray(links)) return [];
  return links.flatMap((link) => {
    if (!link || typeof link !== 'object') return [];
    const item = link as Record<string, unknown>;
    if (typeof item.label !== 'string' || typeof item.url !== 'string') return [];
    return [{ label: item.label, url: item.url }];
  });
}

export function quickLinksToText(links: QuickLink[]): string {
  return links.map((link) => `${link.label} | ${link.url}`).join('\n');
}

export function parseQuickLinksText(text: string): QuickLink[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .flatMap((line) => {
      const [label, ...urlParts] = line.split('|');
      const url = urlParts.join('|').trim();
      if (!label?.trim() || !url) return [];
      return [{ label: label.trim(), url }];
    });
}
