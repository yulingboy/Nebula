import { z } from 'zod';

export interface SettingDefinition<T = unknown> {
  key: string;
  label: string;
  description: string;
  category: string;
  schema: z.ZodType<T>;
  defaultValue: T;
  sensitive: false;
  restartRequired: false;
}

export const SETTING_DEFINITIONS: readonly SettingDefinition[] = [
  {
    key: 'general.siteName',
    label: '系统名称',
    description: '显示在浏览器标题与登录页上的站点名称',
    category: '常规设置',
    schema: z.string().trim().min(1).max(80),
    defaultValue: 'Workspace',
    sensitive: false,
    restartRequired: false,
  },
  {
    key: 'general.siteDescription',
    label: '系统描述',
    description: '简短描述这个 Workspace 的用途',
    category: '常规设置',
    schema: z.string().trim().max(300),
    defaultValue: '自托管应用管理平台',
    sensitive: false,
    restartRequired: false,
  },
  {
    key: 'appearance.defaultTheme',
    label: '默认主题',
    description: '新访客的默认主题；用户仍可在顶部导航切换',
    category: '外观设置',
    schema: z.enum(['light', 'dark', 'system']),
    defaultValue: 'system',
    sensitive: false,
    restartRequired: false,
  },
  {
    key: 'appearance.primaryColor',
    label: '主色',
    description: 'Mantine 主题的主色（#RRGGBB）',
    category: '外观设置',
    schema: z.string().regex(/^#[0-9a-fA-F]{6}$/, '必须是 #RRGGBB 颜色'),
    defaultValue: '#ED4B50',
    sensitive: false,
    restartRequired: false,
  },
];

export const SETTING_CATEGORIES = [...new Set(SETTING_DEFINITIONS.map((item) => item.category))];

export function getSettingDefinition(key: string): SettingDefinition | undefined {
  return SETTING_DEFINITIONS.find((item) => item.key === key);
}
