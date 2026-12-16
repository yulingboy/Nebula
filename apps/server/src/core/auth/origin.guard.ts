import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { getTrustedOrigins } from '../config/env';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class OriginGuard implements CanActivate {
  private readonly allowedOrigins: string[];

  constructor(config: ConfigService) {
    this.allowedOrigins = getTrustedOrigins({
      APP_URL: config.getOrThrow<string>('APP_URL'),
      BETTER_AUTH_URL: config.get<string>('BETTER_AUTH_URL'),
      TRUSTED_ORIGINS: config.get<string>('TRUSTED_ORIGINS') ?? '',
    });
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(request.method.toUpperCase())) return true;

    const origin = request.headers.origin?.replace(/\/$/, '');
    if (!origin) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'ORIGIN_REQUIRED',
        message: '状态变更请求必须携带受信任的 Origin 请求头',
      });
    }
    if (!this.allowedOrigins.includes(origin)) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'INVALID_ORIGIN',
        message: '请求来源不在受信任列表中',
      });
    }
    return true;
  }
}
