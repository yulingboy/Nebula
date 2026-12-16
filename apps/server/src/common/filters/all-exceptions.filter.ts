import {
  ArgumentsHost,
  Catch,
  HttpException,
  HttpStatus,
  type ExceptionFilter,
} from '@nestjs/common';
import { Prisma } from '@workspace/database';
import type { Request, Response } from 'express';
import { PinoLogger } from 'nestjs-pino';

interface ErrorPayload {
  statusCode: number;
  code: string;
  message: string;
  requestId?: string;
  details?: Record<string, unknown>;
}

const defaultCodes: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  415: 'UNSUPPORTED_MEDIA_TYPE',
  422: 'UNPROCESSABLE_ENTITY',
  429: 'TOO_MANY_REQUESTS',
  500: 'INTERNAL_ERROR',
  503: 'SERVICE_UNAVAILABLE',
};

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext(AllExceptionsFilter.name);
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') throw exception;
    const context = host.switchToHttp();
    const request = context.getRequest<Request>();
    const response = context.getResponse<Response>();
    const requestId = request.requestId ?? request.headers['x-request-id'];

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = '服务器内部错误';
    let details: Record<string, unknown> | undefined;
    let shouldLogError = false;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
        code = defaultCodes[status] ?? 'HTTP_ERROR';
      } else if (body && typeof body === 'object') {
        const payload = body as Record<string, unknown>;
        if (Array.isArray(payload.message)) {
          message = payload.message.join('；');
          code = 'VALIDATION_ERROR';
        } else if (typeof payload.message === 'string') {
          message = payload.message;
        }
        if (typeof payload.code === 'string') code = payload.code;
        else code = defaultCodes[status] ?? 'HTTP_ERROR';
        const extras = Object.fromEntries(
          Object.entries(payload).filter(
            ([key]) => !['statusCode', 'code', 'message', 'error'].includes(key),
          ),
        );
        if (Object.keys(extras).length > 0) details = extras;
      }
      shouldLogError = status >= 500;
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        status = 409;
        code = 'CONFLICT';
        message = '数据已存在或违反唯一约束';
      } else if (exception.code === 'P2025') {
        status = 404;
        code = 'NOT_FOUND';
        message = '请求的资源不存在';
      } else if (exception.code === 'P2003') {
        status = 409;
        code = 'REFERENCE_CONFLICT';
        message = '该资源仍被其他数据引用';
      } else if (exception.code === 'P2034') {
        status = 409;
        code = 'TRANSACTION_CONFLICT';
        message = '并发修改冲突，请重试';
      } else {
        shouldLogError = true;
      }
    } else {
      shouldLogError = true;
    }

    if (shouldLogError) {
      this.logger.error({ err: exception, requestId }, '请求处理失败');
    }
    const payload: ErrorPayload = {
      statusCode: status,
      code,
      message,
      ...(requestId ? { requestId: String(requestId) } : {}),
      ...(details ? { details } : {}),
    };
    if (!response.headersSent) response.status(status).json(payload);
  }
}
