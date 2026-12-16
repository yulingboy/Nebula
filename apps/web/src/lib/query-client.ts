import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { ApiError, getErrorMessage } from '@workspace/api-client';

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: { errorTitle: string };
  }
}

let redirectingToLogin = false;

function redirectToLogin() {
  if (window.location.pathname === '/login' || redirectingToLogin) return;
  redirectingToLogin = true;
  window.location.replace('/login');
}

function handleUnauthorized(error: unknown): boolean {
  if (error instanceof ApiError && error.status === 401) {
    redirectToLogin();
    return true;
  }
  return false;
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error) => {
      // 查询错误由页面的 ErrorState 展示；这里只统一处理会话过期。
      handleUnauthorized(error);
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      if (handleUnauthorized(error)) return;
      notifications.show({
        title: mutation.meta?.errorTitle ?? '操作失败',
        message: getErrorMessage(error),
        color: 'red',
      });
    },
  }),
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
