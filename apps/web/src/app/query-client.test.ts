/// <reference types="bun" />
import { test, expect } from 'bun:test';
import { QueryClient } from '@tanstack/react-query';
import { keys } from './query-keys';
import { invalidateApps, invalidateMembership } from './query-client';

test('membership changes invalidate group details and paged candidates without evicting icons', async () => {
  const client = new QueryClient();
  const affected = [
    keys.groupList,
    keys.groupDetail('g'),
    keys.groupOptions,
    [...keys.users, 'options', 'Ann'],
    keys.me,
    keys.catalog,
    keys.dashboard,
  ];
  for (const key of [...affected, keys.icons]) client.setQueryData(key, {});
  await invalidateMembership(client);
  for (const key of affected) expect(client.getQueryState(key)?.isInvalidated).toBe(true);
  expect(client.getQueryState(keys.icons)?.isInvalidated).toBe(false);
  client.clear();
});
test('only deletion also refreshes permissions when updating the app catalog', async () => {
  const client = new QueryClient();
  client.setQueryData(keys.permissions, {});
  await invalidateApps(client);
  expect(client.getQueryState(keys.permissions)?.isInvalidated).toBe(false);
  await invalidateApps(client, true);
  expect(client.getQueryState(keys.permissions)?.isInvalidated).toBe(true);
  client.clear();
});
