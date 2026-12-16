/**
 * 权限目录是前后端共用的唯一事实来源。
 * 数据库只保存权限标识，不在运行时接受未知权限。
 */
export const PERMISSION_DEFINITIONS = [
  { id: 'board:list', name: '查看看板', description: '查看被授权或公开的看板', group: '看板' },
  { id: 'board:create', name: '创建看板', description: '创建自己的看板', group: '看板' },
  {
    id: 'board:manage-all',
    name: '管理全部看板',
    description: '绕过看板资源 ACL 管理所有看板',
    group: '看板',
  },
  { id: 'app:list', name: '查看应用', description: '查看被授权的应用入口', group: '应用' },
  { id: 'app:create', name: '创建应用', description: '创建新的应用入口', group: '应用' },
  {
    id: 'app:manage-all',
    name: '管理全部应用',
    description: '绕过应用资源 ACL 管理所有应用',
    group: '应用',
  },
  { id: 'widget:use', name: '使用组件', description: '在可编辑的看板中添加组件', group: '组件' },
  {
    id: 'widget:manage',
    name: '管理组件',
    description: '配置组件实例与迁移组件配置',
    group: '组件',
  },
  {
    id: 'integration:list',
    name: '查看集成',
    description: '查看被授权的服务集成',
    group: '服务集成',
  },
  { id: 'integration:create', name: '创建集成', description: '创建服务集成', group: '服务集成' },
  {
    id: 'integration:manage-all',
    name: '管理全部集成',
    description: '管理所有集成及凭据',
    group: '服务集成',
  },
  {
    id: 'integration:execute',
    name: '执行集成',
    description: '执行集成提供的受控操作',
    group: '服务集成',
  },
  { id: 'icon:read', name: '查看图标', description: '浏览可用图标', group: '图标' },
  { id: 'icon:manage', name: '管理图标', description: '上传与删除图标', group: '图标' },
  { id: 'user:read', name: '查看用户', description: '查看用户列表与详情', group: '用户与群组' },
  { id: 'user:manage', name: '管理用户', description: '编辑、禁用或删除用户', group: '用户与群组' },
  { id: 'user:invite', name: '邀请用户', description: '创建并撤销用户邀请', group: '用户与群组' },
  { id: 'group:read', name: '查看群组', description: '查看群组、成员与权限', group: '用户与群组' },
  {
    id: 'group:manage',
    name: '管理群组',
    description: '创建、编辑与删除自定义群组',
    group: '用户与群组',
  },
  {
    id: 'group:assign-members',
    name: '管理群组成员',
    description: '添加或移除群组成员',
    group: '用户与群组',
  },
  {
    id: 'group:assign-permissions',
    name: '分配群组权限',
    description: '修改群组拥有的权限',
    group: '用户与群组',
  },
  {
    id: 'permission:read',
    name: '查询权限',
    description: '查看权限目录与有效权限诊断',
    group: '权限',
  },
  { id: 'session:read', name: '查看会话', description: '查看登录会话', group: '会话' },
  { id: 'session:revoke', name: '撤销会话', description: '强制用户下线', group: '会话' },
  { id: 'audit:read', name: '查看审计日志', description: '查询业务审计与脱敏详情', group: '审计' },
  { id: 'audit:export', name: '导出审计日志', description: '导出审计查询结果', group: '审计' },
  { id: 'log:read', name: '查看系统日志', description: '查询受保护的运行日志缓冲', group: '系统' },
  { id: 'system:read', name: '查看系统状态', description: '查看系统健康与资源信息', group: '系统' },
  { id: 'job:read', name: '查看任务', description: '查看任务及执行历史', group: '系统' },
  { id: 'job:manage', name: '管理任务', description: '手动触发允许执行的任务', group: '系统' },
  { id: 'settings:read', name: '查看系统设置', description: '查看非敏感系统设置', group: '系统' },
  { id: 'settings:update', name: '修改系统设置', description: '更新白名单系统设置', group: '系统' },
  { id: 'backup:manage', name: '备份与恢复', description: '执行系统备份与恢复', group: '系统' },
] as const;

export type PermissionId = (typeof PERMISSION_DEFINITIONS)[number]['id'];

export const ALL_PERMISSION_IDS: readonly PermissionId[] = PERMISSION_DEFINITIONS.map(
  (permission) => permission.id,
);

export const PERMISSION_GROUPS = [
  '看板',
  '应用',
  '组件',
  '服务集成',
  '图标',
  '用户与群组',
  '权限',
  '会话',
  '审计',
  '系统',
] as const;

const permissionIdSet = new Set<string>(ALL_PERMISSION_IDS);

export function isKnownPermission(value: string): value is PermissionId {
  return permissionIdSet.has(value);
}

export function sanitizePermissions(values: readonly string[]): PermissionId[] {
  return [...new Set(values)].filter(isKnownPermission);
}

/** 系统群组通过不可变的 systemKey 识别，不使用角色体系。 */
export const SYSTEM_GROUP_KEYS = {
  administrators: 'administrators',
  members: 'members',
  guests: 'guests',
} as const;

export type SystemGroupKey = (typeof SYSTEM_GROUP_KEYS)[keyof typeof SYSTEM_GROUP_KEYS];

export const SYSTEM_GROUPS = [
  {
    systemKey: SYSTEM_GROUP_KEYS.administrators,
    name: 'Administrators',
    description: '系统管理员，拥有全部已定义权限',
    color: '#ED4B50',
  },
  {
    systemKey: SYSTEM_GROUP_KEYS.members,
    name: 'Members',
    description: '普通用户，拥有默认基础权限',
    color: '#228BE6',
  },
  {
    systemKey: SYSTEM_GROUP_KEYS.guests,
    name: 'Guests',
    description: '匿名公开资源的虚拟群组，不是实际成员关系',
    color: '#868E96',
  },
] as const;

export const DEFAULT_MEMBER_PERMISSIONS: readonly PermissionId[] = [
  'board:list',
  'board:create',
  'app:list',
  'app:create',
  'widget:use',
  'integration:list',
  'icon:read',
  'settings:read',
];

export const ACCESS_LEVELS = ['VIEW', 'EDIT', 'MANAGE'] as const;
export type AccessLevel = (typeof ACCESS_LEVELS)[number];

const accessLevelRank: Record<AccessLevel, number> = { VIEW: 1, EDIT: 2, MANAGE: 3 };

export function accessLevelSatisfies(actual: AccessLevel, required: AccessLevel): boolean {
  return accessLevelRank[actual] >= accessLevelRank[required];
}
