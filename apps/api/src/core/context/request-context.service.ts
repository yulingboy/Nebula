import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

@Injectable()
export class RequestContextService {
  constructor(private readonly cls: ClsService) {}

  private safeRead<T>(reader: () => T): T | undefined {
    try {
      return reader();
    } catch {
      // Better Auth 钩子等路径可能不在 Nest 的 CLS 中间件上下文中。
      return undefined;
    }
  }

  get requestId(): string | undefined {
    return this.safeRead(() => this.cls.getId());
  }

  get ipAddress(): string | undefined {
    const value: unknown = this.safeRead(() => this.cls.get('ipAddress'));
    return typeof value === 'string' ? value : undefined;
  }

  get userAgent(): string | undefined {
    const value: unknown = this.safeRead(() => this.cls.get('userAgent'));
    return typeof value === 'string' ? value : undefined;
  }
}
