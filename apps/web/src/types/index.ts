import type {
  AccessGrant,
  AppHealthCheckConfig,
  AppHealthCheckResult,
  Paginated,
  PermissionDefinitionDto,
  SearchEngineDto,
  SetupStatusDto,
} from '@workspace/contracts';

export type {
  AppHealthCheckConfig,
  AppHealthCheckResult,
  Paginated,
  PermissionDefinitionDto,
  SearchEngineDto,
  SetupStatusDto,
};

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
  minimumPasswordLength?: number;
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
  memberVersion: string;
  permissionVersion: string;
  description?: string | null;
  type: 'SYSTEM' | 'CUSTOM';
  permissions: string[];
  members: GroupMember[];
  counts: { appAccess: number };
  createdAt: string;
  updatedAt: string;
}

export type GroupListItem = Omit<
  GroupDetail,
  'memberVersion' | 'permissionVersion' | 'permissions' | 'members' | 'counts'
> & {
  counts: { members: number; permissions: number; appAccess: number };
};
export interface GroupsResponse {
  items: GroupListItem[];
}

export interface AccessGrantWithGroup extends AccessGrant {
  group: GroupSummary;
}

export type CatalogApp = Pick<
  AppItem,
  'id' | 'name' | 'slug' | 'description' | 'url' | 'icon' | 'iconUrl' | 'category' | 'isFavorite'
>;

export interface AppItem {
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
  ownerName: string;
  createdAt: string;
  updatedAt: string;
  access: AccessGrantWithGroup[];
  isFavorite: boolean;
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

export interface SettingsItem {
  key: string;
  label: string;
  description: string;
  category: string;
  inputType?: 'text' | 'number' | 'boolean' | 'select' | 'color';
  options?: Array<{ value: string; label: string }>;
  min?: number;
  max?: number;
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
  counts: { sessions: number; apps: number };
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

export type HomeWidgetType = 'clock' | 'calendar' | 'note' | 'quick-links' | 'system-overview';

export interface HomeWidgetItem {
  id: string;
  type: HomeWidgetType;
  title: string | null;
  config: Record<string, unknown>;
  enabled: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}
