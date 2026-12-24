import { useState } from 'react';
import { useDebouncedCallback } from '@mantine/hooks';
import { keepPreviousData, useQuery, type QueryKey } from '@tanstack/react-query';
import { usePageBounds } from './use-page-bounds';

// 输入即时回显。提交关键词时同步重置页码或游标，避免用旧条件请求第一页。
export function useListSearch(reset: () => void) {
  const [searchInput, setInput] = useState('');
  const [search, setSearch] = useState('');
  const commit = useDebouncedCallback((value: string) => {
    if (value !== search) {
      setSearch(value);
      reset();
    }
  }, 300);
  function setSearchInput(value: string) {
    setInput(value);
    commit(value);
  }
  return { search, searchInput, setSearchInput, flushSearch: () => commit.flush() };
}

export function useListQuery<F extends object, T extends { pagination: { totalPages: number } }>({
  key,
  initialFilters,
  load,
  retainPage = true,
}: {
  key: QueryKey;
  initialFilters: F;
  load: (params: { page: number; search: string; filters: F }, signal: AbortSignal) => Promise<T>;
  retainPage?: boolean;
}) {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(initialFilters);
  const { search, searchInput, setSearchInput, flushSearch } = useListSearch(() => setPage(1));
  function changeFilters(patch: Partial<F>) {
    flushSearch();
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  }
  const params = { page, search, filters };
  const query = useQuery({
    queryKey: [...key, 'list', params],
    queryFn: ({ signal }) => load(params, signal),
    placeholderData: retainPage ? keepPreviousData : undefined,
  });
  usePageBounds(page, setPage, query);
  return { query, page, setPage, filters, changeFilters, search, searchInput, setSearchInput };
}
