import { expect, test } from 'bun:test';
import { allPages } from './all-pages';

function pageOf(page: number, total: number, ids: string[]) {
  return {
    items: ids.map((id) => ({ id })),
    pagination: { page, pageSize: 100, total, totalPages: Math.ceil(total / 100) },
  };
}

test('collects all pages in order, deduplicating overlapping records', async () => {
  const calls: number[] = [];
  const result = await allPages(async ({ page, pageSize }) => {
    calls.push(page);
    expect(pageSize).toBe(100);
    return pageOf(
      page,
      201,
      Array.from({ length: page === 3 ? 2 : 100 }, (_, i) =>
        String((page - 1) * 100 + i - (page === 3 ? 1 : 0)),
      ),
    );
  });
  expect(calls).toEqual([1, 2, 3]);
  expect(result.items.map((item) => item.id)).toEqual(
    Array.from({ length: 201 }, (_, i) => String(i)),
  );
});

test('empty catalog returns no entries', async () => {
  expect(await allPages(async () => pageOf(1, 0, []))).toEqual({ items: [] });
});

test('later page failures never yield a partial selection', async () => {
  await expect(
    allPages(async ({ page }) => {
      if (page === 2) throw new Error('page 2');
      return pageOf(1, 101, ['first']);
    }),
  ).rejects.toThrow('page 2');
});
