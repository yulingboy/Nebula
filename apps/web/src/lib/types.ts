import type {
  AccessGrant,
  BoardLayouts,
  Paginated,
  PermissionDefinitionDto,
  SetupStatusDto,
  WidgetInstanceDto,
} from '@workspace/contracts';

export type { Paginated, PermissionDefinitionDto, SetupStatusDto, WidgetInstanceDto };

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

export interface MeResponse {
  user: SessionUser;
  permissions: string[];
  groups: GroupSummary[];
}

export interface GroupMember {
  id: string;
  name: string;
  email: string;
  disabledAt?: string | null;
}

export interface GroupDetail extends GroupSummary {
  description?: string | null;
  type: 'SYSTEM' | 'CUSTOM';
  permissions: string[];
  members: GroupMember[];
  counts: { boardAccess: number; appAccess: number; integrationAccess: number };
  createdAt: string;
  updatedAt: string;
}

export interface GroupsResponse {
  items: GroupDetail[];
}

export interface AccessGrantWithGroup extends AccessGrant {
  group: GroupSummary;
}

export interface AppItem {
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
  access: AccessGrantWithGroup[];
  isFavorite: boolean;
  widgetUsageCount: number;
  canEdit: boolean;
  canManage: boolean;
}

export interface CategoryItem {
  id: string;
  name: string;
  color?: string | null;
  sortOrder: number;
  appCount: number;
}

export interface CategoriesResponse {
  items: CategoryItem[];
}

export interface BoardItem {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  ownerId: string;
  ownerName: string;
  visibility: 'PRIVATE' | 'PUBLIC';
  revision: number;
  createdAt: string;
  updatedAt: string;
  canEdit: boolean;
  canManage: boolean;
  widgetCount: number;
}

export interface BoardDetail extends BoardItem {
  layouts: BoardLayouts;
  widgets: WidgetInstanceDto[];
  access: AccessGrantWithGroup[];
}

export interface WidgetDefinitionDto {
  type: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  configVersion: number;
  defaultSize: { w: number; h: number };
  minSize: { w: number; h: number };
  defaultConfig: Record<string, unknown>;
  requiredPermissions: string[];
  requiresIntegration: boolean;
}

export interface SettingsItem {
  key: string;
  label: string;
  description: string;
  category: string;
  sensitive: boolean;
  restartRequired: boolean;
  value: unknown;
  defaultValue: unknown;
}

export interface SettingsResponse {
  values: Record<string, unknown>;
  items: SettingsItem[];
  categories: string[];
}

export interface AuditSummary {
  id: string;
  action: string;
  actorName: string | null;
  resourceName: string | null;
  status: 'SUCCESS' | 'FAILURE' | 'DENIED';
  createdAt: string;
}

export interface DashboardResponse {
  stats: Record<string, number | null>;
  recentAudit: AuditSummary[];
}

export interface AuditLogItem extends AuditSummary {
  actorId: string | null;
  actorType: string;
  resourceType: string;
  resourceId: string | null;
  description: string | null;
  before: unknown;
  after: unknown;
  metadata: unknown;
  ipAddress: string | null;
  userAgent: string | null;
  requestId: string | null;
}

export interface InvitationItem {
  id: string;
  email: string;
  name: string | null;
  groupIds: string[];
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
  createdBy: { id: string; name: string };
}

export interface UserItem {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  disabledAt: string | null;
  createdAt: string;
  updatedAt: string;
  groups: GroupSummary[];
  counts: { sessions: number; apps: number; boards: number };
}

export interface SessionItem {
  id: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  ipAddress: string | null;
  userAgent: string | null;
  userName: string;
  userEmail: string;
  userDisabled: boolean;
  active: boolean;
  isCurrent: boolean;
}

export interface InviteCreatedResponse {
  id: string;
  email: string;
  name: string | null;
  expiresAt: string;
  createdAt: string;
  inviteUrl: string;
}
