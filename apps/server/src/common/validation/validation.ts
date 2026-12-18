import { BadRequestException, ValidationPipe } from '@nestjs/common';
import type { ValidationError } from 'class-validator';

export interface ValidationIssue {
  field: string;
  message: string;
}

function collectValidationIssues(
  errors: ValidationError[],
  parentPath = '',
  issues: ValidationIssue[] = [],
): ValidationIssue[] {
  for (const error of errors) {
    const field = parentPath ? `${parentPath}.${error.property}` : error.property;

    if (error.constraints) {
      for (const [constraint, constraintMessage] of Object.entries(error.constraints)) {
        issues.push({
          field,
          message:
            constraint === 'whitelistValidation' ? `不支持的字段：${field}` : constraintMessage,
        });
      }
    }

    if (error.children?.length) {
      collectValidationIssues(error.children, field, issues);
    }
  }
  return issues;
}

export function validationExceptionFactory(errors: ValidationError[]) {
  const issues = collectValidationIssues(errors);
  const messages = [...new Set(issues.map((issue) => issue.message))];
  return new BadRequestException({
    statusCode: 400,
    code: 'VALIDATION_ERROR',
    message: messages.length > 0 ? messages.join('；') : '请求参数校验失败',
    errors: issues,
  });
}

/** 全局请求体 / 查询参数校验：陌生字段也给出可读提示，并附带结构化错误列表。 */
export function createValidationPipe() {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: { enableImplicitConversion: false },
    stopAtFirstError: true,
    exceptionFactory: validationExceptionFactory,
  });
}
