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

export interface AppDto {
  id: string;
  name: string;
  description?: string | null;
  url: string;
  icon?: string | null;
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
}

export interface AuthMeDto {
  user: SessionUser & { disabledAt?: string | null };
  permissions: string[];
  groups: GroupSummary[];
}

export interface SetupStatusDto {
  initialized: boolean;
  userCount: number;
  siteName: string;
  siteDescription: string;
}
