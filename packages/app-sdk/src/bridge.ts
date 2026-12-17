import { isNebulaHostMessage, type NebulaAppMessage } from './messages';

export interface NebulaBridgeRoute {
  fullPath: string;
  title?: string;
}

export interface NebulaBridgeRouter {
  getCurrentRoute: () => NebulaBridgeRoute;
  afterEach: (callback: (to: NebulaBridgeRoute) => void) => () => void;
  replace: (path: string) => unknown;
}

export interface NebulaBridgeState {
  connected: boolean;
  redirecting: boolean;
  hostOrigin: string | null;
}

export interface NebulaAppBridgeOptions {
  router: NebulaBridgeRouter;
  allowedHostOrigins: readonly string[];
  onStateChange?: (state: NebulaBridgeState) => void;
}

export interface NebulaAppBridge {
  getState: () => NebulaBridgeState;
  reportAuthRequired: (returnTo: string) => void;
  dispose: () => void;
}

function fallbackTitle(route: NebulaBridgeRoute) {
  return route.title?.trim() || 'Nebula App';
}

/**
 * 子应用侧的通信运行时。父框架必须先通过 allowlist 校验后发送 init，
 * 子应用才会正式连上，并开始向这个 origin 回发消息。
 */
export function createNebulaAppBridge({
  router,
  allowedHostOrigins,
  onStateChange,
}: NebulaAppBridgeOptions): NebulaAppBridge {
  if (typeof window === 'undefined') {
    return {
      getState: () => ({ connected: false, redirecting: false, hostOrigin: null }),
      reportAuthRequired: () => undefined,
      dispose: () => undefined,
    };
  }

  const allowed = new Set(allowedHostOrigins.filter(Boolean));
  let hostOrigin: string | null = null;
  let connected = false;
  let redirecting = false;
  let disposed = false;

  const getState = (): NebulaBridgeState => ({ connected, redirecting, hostOrigin });
  const notify = () => onStateChange?.(getState());

  function send(message: NebulaAppMessage) {
    if (!hostOrigin || window.parent === window) return;
    window.parent.postMessage(message, hostOrigin);
  }

  function sendRoute(route: NebulaBridgeRoute) {
    if (!hostOrigin) return;
    send({
      source: 'nebula-app',
      version: 1,
      type: 'route-change',
      payload: { path: route.fullPath, title: fallbackTitle(route) },
    });
  }

  function onMessage(event: MessageEvent) {
    if (disposed || !allowed.has(event.origin)) return;
    if (!isNebulaHostMessage(event.data)) return;
    const message = event.data;

    if (message.type === 'init') {
      if (hostOrigin && hostOrigin !== event.origin) return;
      hostOrigin = event.origin;
      connected = true;
      redirecting = false;
      notify();

      void (async () => {
        const target = message.payload.path;
        if (
          target &&
          target.startsWith('/') &&
          !target.startsWith('//') &&
          target !== router.getCurrentRoute().fullPath
        ) {
          await Promise.resolve(router.replace(target)).catch(() => undefined);
        }
        send({
          source: 'nebula-app',
          version: 1,
          type: 'ready',
          payload: { title: fallbackTitle(router.getCurrentRoute()) },
        });
        sendRoute(router.getCurrentRoute());
      })();
      return;
    }

    if (message.type === 'navigate' && message.payload.path.startsWith('/')) {
      void Promise.resolve(router.replace(message.payload.path)).catch(() => undefined);
    }
  }

  window.addEventListener('message', onMessage);
  const unsubscribeRouter = router.afterEach((to) => sendRoute(to));

  return {
    getState,
    reportAuthRequired(returnTo: string) {
      if (!hostOrigin) return;
      redirecting = true;
      notify();
      send({
        source: 'nebula-app',
        version: 1,
        type: 'auth-required',
        payload: { reason: 'session-expired', returnTo },
      });
    },
    dispose() {
      disposed = true;
      window.removeEventListener('message', onMessage);
      unsubscribeRouter();
    },
  };
}
