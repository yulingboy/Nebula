/** 浏览器与服务端共享的轻量 DTO 契约。OpenAPI 类型由 generate 脚本另行生成。 */
export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  items: T[];
  pagination: Pagination;
}

export interface ApiErrorBody {
  statusCode: number;
  code: string;
  message: string | string[];
  requestId?: string;
  details?: unknown;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  createdAt: string;
}

export interface GroupSummary {
  id: string;
  name: string;
  systemKey?: string | null;
  color?: string | null;
}

export interface AccessGrant {
  groupId: string;
  level: 'VIEW' | 'EDIT' | 'MANAGE';
  group?: GroupSummary;
}

export type AppAccessLevel = AccessGrant['level'];

export interface AppHealthCheckConfig {
  enabled: boolean;
  path?: string;
  timeoutMs?: number;
}

export interface AppHealthCheckResult {
  ok: boolean;
  statusCode: number | null;
  latencyMs: number;
  checkedAt: string;
  error?: string;
}

export interface AppDto {
  iconName?: string | null;
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  url: string;
  icon?: string | null;
  iconId?: string | null;
  iconUrl?: string | null;
  healthCheckConfig?: AppHealthCheckConfig | null;
  categoryId?: string | null;
  category?: { id: string; name: string; color?: string | null } | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  access?: AccessGrant[];
  isFavorite?: boolean;
  canManage?: boolean;
  canEdit?: boolean;
}

export interface PermissionDefinitionDto {
  id: string;
  name: string;
  description: string;
  group: string;
  source?: 'SYSTEM' | 'APP';
  appId?: string;
  appName?: string;
  appSlug?: string;
  module?: string;
  permission?: string;
}

export type CatalogApp = Pick<
  AppDto,
  'id' | 'name' | 'slug' | 'description' | 'url' | 'icon' | 'iconUrl' | 'category'
> & { isFavorite: boolean };

export interface AuthMeDto {
  minimumPasswordLength?: number;
  user: SessionUser & { disabledAt?: string | null };
  permissions: string[];
  groups: GroupSummary[];
}

export interface SetupStatusDto {
  initialized: boolean;
  userCount: number;
  siteName: string;
  siteDescription: string;
  loginNotice?: string;
  defaultTheme?: 'light' | 'dark' | 'system';
  primaryColor?: string;
}

export interface SearchEngineDto {
  id: string;
  name: string;
  urlTemplate: string;
  icon?: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_AVATAR_PATHS = [
  '/avatars/avatar-01.svg',
  '/avatars/avatar-02.svg',
  '/avatars/avatar-03.svg',
  '/avatars/avatar-04.svg',
  '/avatars/avatar-05.svg',
  '/avatars/avatar-06.svg',
  '/avatars/avatar-07.svg',
  '/avatars/avatar-08.svg',
  '/avatars/avatar-09.svg',
  '/avatars/avatar-10.svg',
  '/avatars/avatar-11.svg',
  '/avatars/avatar-12.svg',
] as const;

export type DefaultAvatarPath = (typeof DEFAULT_AVATAR_PATHS)[number];

/** 权限点中代表内置框架应用的固定 appId；框架不可删除，但可拥有自定义权限点。 */
export const FRAMEWORK_APP_KEY = '__framework__';
