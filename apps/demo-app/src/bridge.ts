import { createNebulaVueBridge } from '@workspace/app-sdk/vue';
import router from './router';

/** 开发环境兼容本地主站常见的两种 hostname；生产用 VITE_NEBULA_HOST_ORIGIN 配置。 */
const configuredHostOrigins = (import.meta.env.VITE_NEBULA_HOST_ORIGIN as string | undefined)
  ?.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const allowedHostOrigins = [
  ...(configuredHostOrigins ?? []),
  ...(import.meta.env.DEV ? ['http://localhost:5173', 'http://127.0.0.1:5173'] : []),
];

const { bridge, state } = createNebulaVueBridge({ router, allowedHostOrigins });

export const bridgeState = state;
export const reportAuthRequired = (returnTo: string) => bridge.reportAuthRequired(returnTo);
