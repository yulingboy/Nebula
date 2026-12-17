import { notifications } from '@mantine/notifications';
import { createApiClient, getErrorMessage } from '@workspace/api-client';

let redirectingToLogin = false;

function redirectToLogin() {
  if (window.location.pathname === '/login' || redirectingToLogin) return;
  redirectingToLogin = true;
  const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  const redirect = returnTo && returnTo !== '/' ? `?redirect=${encodeURIComponent(returnTo)}` : '';
  window.location.replace(`/login${redirect}`);
}

export const api = createApiClient({
  onError: (error, context) => {
    if (error.status === 401) {
      redirectToLogin();
      return;
    }

    // 查询请求的错误由页面内的 ErrorState 展示，避免 toast 与错误面板重复。
    if (context.method === 'GET') return;

    notifications.show({
      id: 'api-error',
      title: '操作失败',
      message: getErrorMessage(error),
      color: 'red',
    });
  },
});
