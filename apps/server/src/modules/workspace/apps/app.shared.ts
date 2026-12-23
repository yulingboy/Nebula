import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@workspace/database';
import type { AuthorizationService } from '../../../core/authorization/authorization.service';

export const groupSummarySelect = { id: true, name: true, color: true, systemKey: true } as const;

export function appSnapshot(app: {
  name: string;
  slug: string;
  description: string | null;
  url: string;
  icon: string | null;
  iconId: string | null;
  healthCheckConfig: unknown;
  categoryId: string | null;
}) {
  return {
    name: app.name,
    slug: app.slug,
    description: app.description,
    url: app.url,
    icon: app.icon,
    iconId: app.iconId,
    healthCheckConfig: app.healthCheckConfig ?? null,
    categoryId: app.categoryId,
  };
}

/** 应用读模型统一 include；favorite 状态按当前用户过滤。 */
export function appInclude(userId: string) {
  return {
    iconAsset: { select: { originalName: true } },
    createdBy: { select: { name: true } },
    category: { select: { id: true, name: true, color: true } },
    groupAccess: {
      include: { group: { select: groupSummarySelect } },
      orderBy: { group: { name: 'asc' as const } },
    },
    favorites: { where: { userId }, select: { userId: true }, take: 1 },
  };
}

export type AppWithRelations = Prisma.AppGetPayload<{
  include: ReturnType<typeof appInclude>;
}>;

export interface AppAccessInfo {
  level: 'VIEW' | 'EDIT' | 'MANAGE' | 'NONE';
  canView: boolean;
  canEdit: boolean;
  canManage: boolean;
}

interface AccessTarget {
  createdById: string;
  groupAccess: ReadonlyArray<{ groupId: string; level: 'VIEW' | 'EDIT' | 'MANAGE' }>;
}

export async function getAppAccess(
  authorization: AuthorizationService,
  userId: string,
  app: AccessTarget,
): Promise<AppAccessInfo> {
  const effective = await authorization.getEffectivePermissions(userId);
  const groupIds = new Set(await authorization.getUserGroupIds(userId));
  return resolveAppAccess(userId, effective.has('app:manage-all'), groupIds, app);
}

/** 所有者与 app:manage-all 恒为 MANAGE，其他用户按群组 ACL 的最高级别。 */
export function resolveAppAccess(
  userId: string,
  manageAll: boolean,
  groupIds: ReadonlySet<string>,
  app: AccessTarget,
): AppAccessInfo {
  const levels = app.groupAccess
    .filter((grant) => groupIds.has(grant.groupId))
    .map((grant) => grant.level);
  if (app.createdById === userId || manageAll) levels.push('MANAGE');
  const level = levels.includes('MANAGE')
    ? 'MANAGE'
    : levels.includes('EDIT')
      ? 'EDIT'
      : levels.includes('VIEW')
        ? 'VIEW'
        : 'NONE';
  return {
    level,
    canView: level !== 'NONE',
    canEdit: level === 'EDIT' || level === 'MANAGE',
    canManage: level === 'MANAGE',
  };
}

export function serializeApp(app: AppWithRelations, access: AppAccessInfo) {
  return {
    id: app.id,
    name: app.name,
    slug: app.slug,
    description: app.description,
    url: app.url,
    icon: app.icon,
    iconId: app.iconId,
    iconName: app.iconAsset?.originalName ?? null,
    iconUrl: app.iconId ? `/api/v1/icons/${app.iconId}/content` : app.icon,
    healthCheckConfig: app.healthCheckConfig ?? null,
    categoryId: app.categoryId,
    category: app.category,
    createdById: app.createdById,
    ownerName: app.createdBy.name,
    createdAt: app.createdAt,
    updatedAt: app.updatedAt,
    access: app.groupAccess.map((grant) => ({
      groupId: grant.groupId,
      group: grant.group,
      level: grant.level,
    })),
    isFavorite: app.favorites.length > 0,
    canEdit: access.canEdit,
    canManage: access.canManage,
  };
}

export function appNotFound(): NotFoundException {
  return new NotFoundException({
    statusCode: 404,
    code: 'APP_NOT_FOUND',
    message: '应用不存在或无权访问',
  });
}
