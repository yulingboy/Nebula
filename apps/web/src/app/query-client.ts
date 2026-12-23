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

// 只通知同源窗口重新取数，不在窗口之间传输应用或用户数据。
export function invalidateAppAccess(client: QueryClient) {
  return Promise.all(
    ['permissions', 'groups', 'me', 'dashboard'].map((key) =>
      client.invalidateQueries({ queryKey: [key] }),
    ),
  );
}

export function invalidateApps(client: QueryClient, deleted = false) {
  try {
    localStorage.setItem(catalogChangeKey, (deleted ? 'deleted:' : '') + Date.now());
  } catch {
    // 无法访问浏览器存储时，仍刷新当前窗口。
  }
  const apps = client.invalidateQueries({ queryKey: ['apps'] });
  return deleted ? Promise.all([apps, invalidateAppAccess(client)]) : apps;
}

export function watchAppChanges() {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== catalogChangeKey) return;
    void queryClient.invalidateQueries({ queryKey: ['apps'] });
    if (event.newValue?.startsWith('deleted:')) void invalidateAppAccess(queryClient);
    else void queryClient.invalidateQueries({ queryKey: ['me'] });
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}
