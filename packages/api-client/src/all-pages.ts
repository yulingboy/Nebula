import type { Paginated } from '@workspace/contracts';

/** 用于需要完整候选集的本地筛选器。串行读取，任何一页失败时不展示残缺目录。 */
export async function allPages<T extends { id: string }>(
  load: (params: { page: number; pageSize: number }) => Promise<Paginated<T>>,
  signal?: AbortSignal,
) {
  const byId = new Map<string, T>();
  let pages = 1;
  for (let page = 1; page <= pages; page++) {
    signal?.throwIfAborted();
    const result = await load({ page, pageSize: 100 });
    if (page === 1) pages = result.pagination.totalPages;
    for (const item of result.items) byId.set(item.id, item);
    if (!result.items.length) break;
  }
  return { items: [...byId.values()] };
}
