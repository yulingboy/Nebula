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
export function invalidateApps(client: QueryClient) {
  try {
    localStorage.setItem(catalogChangeKey, String(Date.now()));
  } catch {
    // 无法访问浏览器存储时，仍刷新当前窗口。
  }
  return client.invalidateQueries({ queryKey: ['apps'] });
}

export function watchAppChanges() {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== catalogChangeKey) return;
    void queryClient.invalidateQueries({ queryKey: ['apps'] });
    void queryClient.invalidateQueries({ queryKey: ['me'] });
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}
