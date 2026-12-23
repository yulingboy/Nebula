import { keys } from './query-keys';
import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@workspace/api-client';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (error instanceof ApiError && [400, 401, 403, 404, 409].includes(error.status)) {
          return false;
        }
        return failureCount < 1;
      },
    },
    mutations: { retry: false },
  },
});

const catalogChangeKey = 'workspace-apps-updated';

function invalidate(client: QueryClient, ...prefixes: readonly (readonly string[])[]) {
  return Promise.all(prefixes.map((queryKey) => client.invalidateQueries({ queryKey })));
}

export function invalidateAppAccess(client: QueryClient) {
  return invalidate(client, keys.permissions, keys.groups, keys.me, keys.dashboard);
}

export function invalidateMembership(client: QueryClient) {
  return Promise.all([
    invalidateApps(client),
    invalidate(client, keys.users, keys.groups, keys.me),
  ]);
}

export function invalidateApps(client: QueryClient, deleted = false) {
  try {
    localStorage.setItem(catalogChangeKey, (deleted ? 'deleted:' : '') + Date.now());
  } catch {
    // 无法访问浏览器存储时，仍刷新当前窗口。
  }
  return deleted
    ? Promise.all([invalidate(client, keys.apps), invalidateAppAccess(client)])
    : invalidate(client, keys.apps, keys.dashboard);
}

export function watchAppChanges() {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== catalogChangeKey) return;
    void invalidate(queryClient, keys.apps);
    if (event.newValue?.startsWith('deleted:')) void invalidateAppAccess(queryClient);
    else void invalidate(queryClient, keys.me, keys.dashboard);
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}
