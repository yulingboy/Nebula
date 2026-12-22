import { queryOptions } from '@tanstack/react-query';
import { allPages } from '@workspace/api-client';
import { listApps } from './apps';

// 首页、目录、快捷搜索和权限选择器共用快照，应用变更时由 ['apps'] 统一失效。
export const appCatalog = queryOptions({
  queryKey: ['apps', 'catalog'],
  queryFn: ({ signal }) => allPages(listApps, signal),
});
