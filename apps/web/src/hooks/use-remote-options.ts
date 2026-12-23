import { useMemo, useState } from 'react';
import { useDebouncedValue } from '@mantine/hooks';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { Paginated } from '@/types';

export function useRemoteOptions<T extends { id: string }>(
  prefix: readonly string[],
  enabled: boolean,
  load: (
    params: { page: number; pageSize: number; search: string },
    signal: AbortSignal,
  ) => Promise<Paginated<T>>,
) {
  const [input, setInput] = useState('');
  const [search] = useDebouncedValue(input.trim(), 250);
  const query = useInfiniteQuery({
    queryKey: [...prefix, 'options', search],
    enabled,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => load({ page: pageParam, pageSize: 30, search }, signal),
    getNextPageParam: ({ pagination: p }) => (p.page < p.totalPages ? p.page + 1 : undefined),
  });
  const items = useMemo(
    () => [
      ...new Map(
        query.data?.pages.flatMap((page) => page.items).map((item) => [item.id, item]),
      ).values(),
    ],
    [query.data],
  );
  const options = {
    onSearchChange: setInput,
    loading: query.isFetching || search !== input.trim(),
    scrollAreaProps: {
      onBottomReached: () => {
        if (query.hasNextPage && !query.isFetching) void query.fetchNextPage();
      },
    },
  };
  return { query, items, options, reset: () => setInput('') };
}
