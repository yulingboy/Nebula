import { z } from 'zod';

export interface SettingDefinition<T = unknown> {
  key: string;
  label: string;
  description: string;
  category: string;
  inputType: 'text' | 'number' | 'boolean' | 'select' | 'color';
  options?: ReadonlyArray<{ value: string; label: string }>;
  min?: number;
  max?: number;
  schema: z.ZodType<T>;
  defaultValue: T;
  sensitive: false;
  restartRequired: false;
}

export const SETTING_DEFINITIONS: readonly SettingDefinition[] = [
  {
    key: 'general.siteName',
    label: '系统名称',
    description: '显示在浏览器标题、侧边栏与登录页上的站点名称',
    category: '常规设置',
    inputType: 'text',
    schema: z.string().trim().min(1).max(80),
    defaultValue: 'Workspace',
    sensitive: false,
    restartRequired: false,
  },
  {
    key: 'general.siteDescription',
    label: '系统描述',
    description: '简短描述这个 Workspace 的用途，显示在首页与登录页',
    category: '常规设置',
    inputType: 'text',
    schema: z.string().trim().max(300),
    defaultValue: '自托管应用管理平台',
    sensitive: false,
    restartRequired: false,
  },
  {
    key: 'general.loginNotice',
    label: '登录页提示文案',
    description: '显示在登录表单下方的安全或使用提示',
    category: '常规设置',
    inputType: 'text',
    schema: z.string().trim().max(200),
    defaultValue: '登录即表示你正在访问受保护的内部系统。',
    sensitive: false,
    restartRequired: false,
  },
  {
    key: 'appearance.defaultTheme',
    label: '默认主题',
    description: '新访客的默认主题；用户仍可在顶部导航切换',
    category: '外观设置',
    inputType: 'select',
    options: [
      { value: 'light', label: '浅色' },
      { value: 'dark', label: '深色' },
      { value: 'system', label: '跟随系统' },
    ],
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
    inputType: 'color',
    schema: z.string().regex(/^#[0-9a-fA-F]{6}$/, '必须是 #RRGGBB 颜色'),
    defaultValue: '#ED4B50',
    sensitive: false,
    restartRequired: false,
  },
  {
    key: 'security.minPasswordLength',
    label: '最小密码长度',
    description: '管理员新建用户与重置密码时的最小长度要求（8–64 位）',
    category: '安全与认证',
    inputType: 'number',
    min: 8,
    max: 64,
    schema: z.coerce.number().int().min(8).max(64),
    defaultValue: 10,
    sensitive: false,
    restartRequired: false,
  },
  {
    key: 'security.auditRetentionDays',
    label: '审计日志保留天数',
    description: '审计日志清理任务会删除早于该天数的历史审计记录（7–3650 天）',
    category: '安全与认证',
    inputType: 'number',
    min: 7,
    max: 3650,
    schema: z.coerce.number().int().min(7).max(3650),
    defaultValue: 90,
    sensitive: false,
    restartRequired: false,
  },
  {
    key: 'operations.healthCheckDefaultTimeoutMs',
    label: '应用健康检查默认超时（毫秒）',
    description: '当应用未单独指定超时时间时使用的健康检查超时上限（500–10000 ms）',
    category: '运维与日志',
    inputType: 'number',
    min: 500,
    max: 10_000,
    schema: z.coerce.number().int().min(500).max(10_000),
    defaultValue: 3000,
    sensitive: false,
    restartRequired: false,
  },
  {
    key: 'operations.systemLogRetentionLines',
    label: '系统日志保留条数',
    description: '内存与持久化系统日志文件保留的最大日志条数（100–5000 条）',
    category: '运维与日志',
    inputType: 'number',
    min: 100,
    max: 5000,
    schema: z.coerce.number().int().min(100).max(5000),
    defaultValue: 1000,
    sensitive: false,
    restartRequired: false,
  },
  {
    key: 'operations.autoCleanupScheduleEnabled',
    label: '启用定时维护任务',
    description: '按内置计划自动执行过期会话清理、验证令牌清理与审计日志保留清理',
    category: '运维与日志',
    inputType: 'boolean',
    schema: z.boolean(),
    defaultValue: true,
    sensitive: false,
    restartRequired: false,
  },
];

export const SETTING_CATEGORIES = [...new Set(SETTING_DEFINITIONS.map((item) => item.category))];

export function getSettingDefinition(key: string): SettingDefinition | undefined {
  return SETTING_DEFINITIONS.find((item) => item.key === key);
}
