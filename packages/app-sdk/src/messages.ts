/** Nebula 工作区父框架与 iframe 子应用之间唯一的 postMessage 协议。 */

export const NEBULA_BRIDGE_VERSION = 1 as const;
export const NEBULA_HOST_SOURCE = 'nebula-host' as const;
export const NEBULA_APP_SOURCE = 'nebula-app' as const;

export interface NebulaBridgeInitPayload {
  appId: string;
  appName: string;
  tabId: string;
  /** 恢复上次或登录前保留的子应用路由（仅相对路径）。 */
  path?: string | null;
}

export interface NebulaBridgeRoutePayload {
  path: string;
  title: string;
}

export interface NebulaBridgeAuthPayload {
  reason: 'unauthenticated' | 'session-expired';
  returnTo: string;
}

export type NebulaHostMessage =
  | {
      source: typeof NEBULA_HOST_SOURCE;
      version: typeof NEBULA_BRIDGE_VERSION;
      type: 'init';
      payload: NebulaBridgeInitPayload;
    }
  | {
      source: typeof NEBULA_HOST_SOURCE;
      version: typeof NEBULA_BRIDGE_VERSION;
      type: 'navigate';
      payload: { path: string };
    };

export type NebulaAppMessage =
  | {
      source: typeof NEBULA_APP_SOURCE;
      version: typeof NEBULA_BRIDGE_VERSION;
      type: 'ready';
      payload: { title: string };
    }
  | {
      source: typeof NEBULA_APP_SOURCE;
      version: typeof NEBULA_BRIDGE_VERSION;
      type: 'route-change';
      payload: NebulaBridgeRoutePayload;
    }
  | {
      source: typeof NEBULA_APP_SOURCE;
      version: typeof NEBULA_BRIDGE_VERSION;
      type: 'auth-required';
      payload: NebulaBridgeAuthPayload;
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function hasValidEnvelope(value: unknown, expectedSource: string) {
  return (
    isRecord(value) &&
    value.source === expectedSource &&
    value.version === NEBULA_BRIDGE_VERSION &&
    typeof value.type === 'string' &&
    isRecord(value.payload)
  );
}

export function isNebulaHostMessage(value: unknown): value is NebulaHostMessage {
  if (!hasValidEnvelope(value, NEBULA_HOST_SOURCE)) return false;
  const message = value as Record<string, unknown>;
  const payload = message.payload as Record<string, unknown>;
  if (message.type === 'init') {
    return (
      typeof payload.appId === 'string' &&
      typeof payload.appName === 'string' &&
      typeof payload.tabId === 'string' &&
      (payload.path === undefined || payload.path === null || typeof payload.path === 'string')
    );
  }
  return message.type === 'navigate' && typeof payload.path === 'string';
}

export function isNebulaAppMessage(value: unknown): value is NebulaAppMessage {
  if (!hasValidEnvelope(value, NEBULA_APP_SOURCE)) return false;
  const message = value as Record<string, unknown>;
  const payload = message.payload as Record<string, unknown>;
  if (message.type === 'ready') return typeof payload.title === 'string';
  if (message.type === 'route-change') {
    return typeof payload.path === 'string' && typeof payload.title === 'string';
  }
  if (message.type === 'auth-required') {
    return (
      (payload.reason === 'unauthenticated' || payload.reason === 'session-expired') &&
      typeof payload.returnTo === 'string'
    );
  }
  return false;
}
