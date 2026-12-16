import type { PermissionId } from '@workspace/permissions';
import { z } from 'zod';

export interface WidgetSize {
  w: number;
  h: number;
}

export interface WidgetDefinition<TConfig = unknown> {
  type: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  configVersion: number;
  defaultSize: WidgetSize;
  minSize: WidgetSize;
  defaultConfig: TConfig;
  requiredPermissions: PermissionId[];
  requiresIntegration: boolean;
  configSchema: z.ZodType<TConfig>;
}

const appLinkConfig = z.object({
  title: z.string().trim().max(80).optional(),
  appId: z.string().trim().max(100).optional(),
  showDescription: z.boolean().default(true),
});

const clockConfig = z.object({
  format: z.enum(['12h', '24h']).default('24h'),
  showSeconds: z.boolean().default(false),
  timeZone: z.string().trim().max(80).optional(),
});

const dateConfig = z.object({
  showWeekday: z.boolean().default(true),
  timeZone: z.string().trim().max(80).optional(),
});

const textConfig = z.object({
  title: z.string().trim().max(80).optional(),
  content: z.string().max(2000).default(''),
  align: z.enum(['left', 'center', 'right']).default('left'),
});

const markdownConfig = z.object({
  title: z.string().trim().max(80).optional(),
  content: z.string().max(8000).default(''),
});

/** 首版代码注册组件；不会从数据库或远端加载可执行 JavaScript。 */
export const WIDGET_DEFINITIONS = [
  {
    type: 'app-link',
    name: '应用入口',
    description: '以卡片形式快速打开一个已授权的应用',
    category: '入口',
    icon: 'IconApps',
    configVersion: 1,
    defaultSize: { w: 3, h: 2 },
    minSize: { w: 2, h: 1 },
    defaultConfig: { showDescription: true },
    requiredPermissions: ['widget:use'],
    requiresIntegration: false,
    configSchema: appLinkConfig,
  },
  {
    type: 'clock',
    name: '时钟',
    description: '显示本地或指定时区的当前时间',
    category: '信息',
    icon: 'IconClock',
    configVersion: 1,
    defaultSize: { w: 3, h: 2 },
    minSize: { w: 2, h: 1 },
    defaultConfig: { format: '24h', showSeconds: false },
    requiredPermissions: ['widget:use'],
    requiresIntegration: false,
    configSchema: clockConfig,
  },
  {
    type: 'date',
    name: '日期',
    description: '显示当前日期与星期',
    category: '信息',
    icon: 'IconCalendar',
    configVersion: 1,
    defaultSize: { w: 3, h: 2 },
    minSize: { w: 2, h: 1 },
    defaultConfig: { showWeekday: true },
    requiredPermissions: ['widget:use'],
    requiresIntegration: false,
    configSchema: dateConfig,
  },
  {
    type: 'text',
    name: '文本',
    description: '展示简短的纯文本内容',
    category: '内容',
    icon: 'IconTypography',
    configVersion: 1,
    defaultSize: { w: 4, h: 2 },
    minSize: { w: 2, h: 1 },
    defaultConfig: { content: '在这里写下说明', align: 'left' },
    requiredPermissions: ['widget:use'],
    requiresIntegration: false,
    configSchema: textConfig,
  },
  {
    type: 'markdown',
    name: 'Markdown',
    description: '渲染经过净化的 Markdown 说明',
    category: '内容',
    icon: 'IconMarkdown',
    configVersion: 1,
    defaultSize: { w: 4, h: 3 },
    minSize: { w: 2, h: 2 },
    defaultConfig: { content: '## 欢迎\n\n使用 **Markdown** 记录信息。' },
    requiredPermissions: ['widget:use'],
    requiresIntegration: false,
    configSchema: markdownConfig,
  },
] as const satisfies readonly WidgetDefinition<unknown>[];

export type WidgetType = (typeof WIDGET_DEFINITIONS)[number]['type'];
export type WidgetConfig = Record<string, unknown>;

export function getWidgetDefinition(type: string): WidgetDefinition<unknown> | undefined {
  return WIDGET_DEFINITIONS.find((definition) => definition.type === type);
}

export interface WidgetConfigValidation {
  success: boolean;
  data?: WidgetConfig;
  error?: string;
}

export function validateWidgetConfig(type: string, config: unknown): WidgetConfigValidation {
  const definition = getWidgetDefinition(type);
  if (!definition) {
    return { success: false, error: `未知组件类型：${type}` };
  }

  const result = definition.configSchema.safeParse(config);
  if (!result.success) {
    return {
      success: false,
      error: result.error.issues.map((issue) => issue.message).join('；'),
    };
  }
  return { success: true, data: result.data as WidgetConfig };
}
