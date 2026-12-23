import { queryOptions } from '@tanstack/react-query';
import { keys } from '@/app/query-keys';
import { api } from '@/api/client';
import type { CatalogApp } from '@/types';

// 标签页校正必须使用完整授权目录，不使用管理列表的分页结果。
export const appCatalog = queryOptions({
  queryKey: keys.catalog,
  queryFn: ({ signal }) => api.get<{ items: CatalogApp[] }>('/apps/catalog', undefined, signal),
  staleTime: 30_000,
  refetchOnWindowFocus: true,
});
