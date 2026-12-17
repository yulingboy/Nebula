import { reactive } from 'vue';
import type { Router, RouteLocationNormalized } from 'vue-router';
import {
  NEBULA_APP_SOURCE,
  NEBULA_BRIDGE_VERSION,
  isNebulaHostMessage,
  type NebulaAppMessage,
} from '@workspace/contracts';

const configuredHostOrigins = (import.meta.env.VITE_NEBULA_HOST_ORIGIN as string | undefined)
  ?.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

/** 开发环境兼容本地主站常见的两种 hostname。 */
const allowedHostOrigins = new Set([
  ...(configuredHostOrigins ?? []),
  ...(import.meta.env.DEV ? ['http://localhost:5173', 'http://127.0.0.1:5173'] : []),
]);

export const bridgeState = reactive({
  connected: false,
  hostOrigin: null as string | null,
  redirecting: false,
});

let hostOrigin: string | null = null;

function titleFor(route: RouteLocationNormalized) {
  return typeof route.meta.title === 'string' ? route.meta.title : 'Nebula Demo';
}

function send(message: NebulaAppMessage) {
  if (!hostOrigin || window.parent === window) return;
  window.parent.postMessage(message, hostOrigin);
}

function sendRoute(route: RouteLocationNormalized) {
  send({
    source: NEBULA_APP_SOURCE,
    version: NEBULA_BRIDGE_VERSION,
    type: 'route-change',
    payload: { path: route.fullPath, title: titleFor(route) },
  });
}

/** 模拟子系统接口返回 401：通知父框架做顶层登录跳转，而不是只跳 iframe。 */
export function reportAuthRequired(returnTo: string) {
  if (!hostOrigin) return;
  bridgeState.redirecting = true;
  send({
    source: NEBULA_APP_SOURCE,
    version: NEBULA_BRIDGE_VERSION,
    type: 'auth-required',
    payload: { reason: 'session-expired', returnTo },
  });
}

export function initNebulaBridge(router: Router) {
  router.afterEach((to) => sendRoute(to));

  window.addEventListener('message', (event) => {
    if (!allowedHostOrigins.has(event.origin)) return;
    if (!isNebulaHostMessage(event.data)) return;
    const message = event.data;

    if (message.type === 'init') {
      if (hostOrigin && hostOrigin !== event.origin) return;
      hostOrigin = event.origin;
      bridgeState.connected = true;
      bridgeState.hostOrigin = hostOrigin;

      void (async () => {
        const target = message.payload.path;
        if (target && target.startsWith('/') && !target.startsWith('//')) {
          await router.replace(target).catch(() => undefined);
        }
        send({
          source: NEBULA_APP_SOURCE,
          version: NEBULA_BRIDGE_VERSION,
          type: 'ready',
          payload: { title: titleFor(router.currentRoute.value) },
        });
        sendRoute(router.currentRoute.value);
      })();
      return;
    }

    if (message.type === 'navigate' && hostOrigin) {
      const target = message.payload.path;
      if (target.startsWith('/') && !target.startsWith('//')) {
        void router.replace(target).catch(() => undefined);
      }
    }
  });

  bridgeState.redirecting = false;
}
