import { Injectable } from '@nestjs/common';
import { SettingsService } from '../../operations/settings/settings.service';
import { AppQueryService } from './app-query.service';
import type { AppHealthCheckConfig, AppHealthCheckResult } from '@workspace/contracts';

@Injectable()
export class AppHealthService {
  constructor(
    private readonly settings: SettingsService,
    private readonly queries: AppQueryService,
  ) {}
  async checkHealth(userId: string, appId: string): Promise<AppHealthCheckResult> {
    const { app } = await this.queries.findAccessible(userId, appId);
    const config = app.healthCheckConfig as Partial<AppHealthCheckConfig> | null;
    const settingValues = await this.settings.getValues();
    const defaultTimeout = Number(settingValues['operations.healthCheckDefaultTimeoutMs'] ?? 3000);
    const timeoutMs = Math.min(Math.max(config?.timeoutMs ?? defaultTimeout, 500), 10_000);
    let targetUrl: string;
    try {
      const base = new URL(app.url);
      if (base.protocol !== 'http:' && base.protocol !== 'https:') {
        throw new Error('仅支持 http/https 协议');
      }
      targetUrl = config?.path ? new URL(config.path, base).toString() : base.toString();
    } catch (error) {
      return {
        ok: false,
        statusCode: null,
        latencyMs: 0,
        checkedAt: new Date().toISOString(),
        error: error instanceof Error ? error.message : '无效的应用地址',
      };
    }

    const started = performance.now();
    try {
      const response = await fetch(targetUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
      });
      const latencyMs = Math.round(performance.now() - started);
      const ok = response.status >= 200 && response.status < 400;
      return {
        ok,
        statusCode: response.status,
        latencyMs,
        checkedAt: new Date().toISOString(),
        ...(ok ? {} : { error: `HTTP ${response.status}` }),
      };
    } catch (error) {
      const latencyMs = Math.round(performance.now() - started);
      return {
        ok: false,
        statusCode: null,
        latencyMs,
        checkedAt: new Date().toISOString(),
        error: error instanceof Error ? error.message : '连接超时或不可达',
      };
    }
  }
}
