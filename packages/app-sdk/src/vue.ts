import { reactive } from 'vue';
import type { Router } from 'vue-router';
import { createNebulaAppBridge } from './bridge';

export interface CreateNebulaVueBridgeOptions {
  router: Router;
  allowedHostOrigins: readonly string[];
}

/** Vue Router 子应用的一行接入方式，返回响应式连接状态和内部 bridge。 */
export function createNebulaVueBridge({
  router,
  allowedHostOrigins,
}: CreateNebulaVueBridgeOptions) {
  const state = reactive({
    connected: false,
    redirecting: false,
    hostOrigin: null as string | null,
  });
  const titleOf = (route: { fullPath: string; meta: { title?: unknown } }) => ({
    fullPath: route.fullPath,
    title: typeof route.meta.title === 'string' ? route.meta.title : undefined,
  });
  const bridge = createNebulaAppBridge({
    allowedHostOrigins,
    onStateChange: (next) => Object.assign(state, next),
    router: {
      afterEach: (callback) => router.afterEach((to) => callback(titleOf(to))),
      replace: (path) => router.replace(path),
      getCurrentRoute: () => titleOf(router.currentRoute.value),
    },
  });
  return { bridge, state };
}
