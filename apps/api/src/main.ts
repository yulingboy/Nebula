import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { toNodeHandler } from 'better-auth/node';
import { json, urlencoded } from 'express';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Logger } from 'nestjs-pino';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AuthService } from './core/auth/auth.service';
import { getTrustedOrigins } from './core/config/env';

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{8,128}$/;

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  const config = app.get(ConfigService);
  const expressApp = app.getHttpAdapter().getInstance();

  expressApp.disable('x-powered-by');
  expressApp.use(
    (
      request: IncomingMessage & { requestId?: string },
      response: ServerResponse,
      next: () => void,
    ) => {
      const supplied = request.headers['x-request-id'];
      const requestId =
        typeof supplied === 'string' && REQUEST_ID_PATTERN.test(supplied) ? supplied : randomUUID();
      request.requestId = requestId;
      response.setHeader('x-request-id', requestId);
      next();
    },
  );

  // Better Auth 必须在 JSON body parser 之前挂载，且保持完整 /api/auth 路径。
  const auth = app.get(AuthService);
  const authHandler = toNodeHandler(auth.handler);
  const authPaths = ['/api/auth', '/api/auth/{*splat}'];
  expressApp.all(
    authPaths,
    (
      request: IncomingMessage & { requestId?: string },
      response: ServerResponse,
      next: (error?: unknown) => void,
    ) => {
      const path = request.url?.split('?')[0] ?? '';
      if (/^\/api\/auth\/sign-up(?:\/|$)/.test(path)) {
        response.statusCode = 403;
        response.setHeader('content-type', 'application/json; charset=utf-8');
        response.end(
          JSON.stringify({
            statusCode: 403,
            code: 'SIGN_UP_DISABLED',
            message: '公开注册已关闭，请联系管理员获取邀请',
            requestId: request.requestId,
          }),
        );
        return;
      }
      Promise.resolve(authHandler(request as never, response as never)).catch(next);
    },
  );

  expressApp.use(json({ limit: '2mb' }));
  expressApp.use(urlencoded({ extended: true, limit: '2mb' }));

  const trustedOrigins = getTrustedOrigins({
    APP_URL: config.getOrThrow<string>('APP_URL'),
    BETTER_AUTH_URL: config.get<string>('BETTER_AUTH_URL'),
    TRUSTED_ORIGINS: config.get<string>('TRUSTED_ORIGINS') ?? '',
  });
  app.enableCors({ origin: trustedOrigins, credentials: true });
  app.use(
    helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'same-site' } }),
  );
  const trustProxy = config.get<string>('TRUST_PROXY');
  if (trustProxy) {
    const value = /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy;
    app
      .getHttpAdapter()
      .getInstance()
      .set('trust proxy', value === 'true' ? true : value === 'false' ? false : value);
  }
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );

  const swaggerEnabled =
    config.get<string>('NODE_ENV') !== 'production' ||
    config.get<string>('SWAGGER_ENABLED') === 'true';
  if (swaggerEnabled) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Workspace API')
        .setDescription('Workspace 自托管应用管理平台 · 业务 API。认证接口位于 /api/auth/*。')
        .setVersion('0.1.0')
        .addCookieAuth('better-auth.session_token')
        .addBearerAuth()
        .build(),
    );
    SwaggerModule.setup('docs', app, document, {
      useGlobalPrefix: true,
      jsonDocumentUrl: 'docs-json',
    });
  }

  app.enableShutdownHooks();
  const port = config.getOrThrow<number>('PORT');
  await app.listen(port, '0.0.0.0');
  const logger = app.get(Logger);
  logger.log(`Workspace API 已启动：http://localhost:${port}/api/v1`);
  if (swaggerEnabled) logger.log(`OpenAPI 文档：http://localhost:${port}/api/docs`);
}

bootstrap().catch((error: unknown) => {
  console.error('Workspace API 启动失败', error);
  process.exit(1);
});
