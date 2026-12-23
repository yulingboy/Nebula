import type { CatalogApp } from '@workspace/contracts';
import type { AppAccessInfo, AppWithRelations } from './app.shared';

type CatalogRow = Pick<
  AppWithRelations,
  'id' | 'name' | 'slug' | 'description' | 'url' | 'icon' | 'iconId' | 'category' | 'favorites'
>;

export function serializeCatalogApp(app: CatalogRow): CatalogApp {
  return {
    id: app.id,
    name: app.name,
    slug: app.slug,
    description: app.description,
    url: app.url,
    icon: app.icon,
    iconUrl: app.iconId ? `/api/v1/icons/${app.iconId}/content` : app.icon,
    category: app.category,
    isFavorite: app.favorites.length > 0,
  };
}

export function serializeApp(app: AppWithRelations, access: AppAccessInfo) {
  return {
    ...serializeCatalogApp(app),
    iconId: app.iconId,
    iconName: app.iconAsset?.originalName ?? null,
    healthCheckConfig: app.healthCheckConfig ?? null,
    categoryId: app.categoryId,
    createdById: app.createdById,
    ownerName: app.createdBy.name,
    createdAt: app.createdAt,
    updatedAt: app.updatedAt,
    access: app.groupAccess.map((grant) => ({
      groupId: grant.groupId,
      group: grant.group,
      level: grant.level,
    })),
    canEdit: access.canEdit,
    canManage: access.canManage,
  };
}
