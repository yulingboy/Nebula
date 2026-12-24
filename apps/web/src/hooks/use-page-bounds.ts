import { useEffect } from 'react';

/** 删除、撤销或后台刷新可能使末页消失。只使用本次请求的分页信息。 */
export function usePageBounds(
  page: number,
  setPage: (page: number) => void,
  query: { data?: { pagination: { totalPages: number } }; isPlaceholderData: boolean },
) {
  const total = query.isPlaceholderData ? undefined : query.data?.pagination.totalPages;
  useEffect(() => {
    if (total !== undefined && page > Math.max(1, total)) setPage(Math.max(1, total));
  }, [page, total, setPage]);
}
