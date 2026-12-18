import { describe, expect, test } from 'bun:test';
import { plainToInstance } from 'class-transformer';
import { validate, type ValidationError } from 'class-validator';
import { CreateAppDto } from '../../modules/workspace/apps/dto/apps.dto';
import { validationExceptionFactory } from './validation';

async function validationBody(input: unknown) {
  const dto = plainToInstance(CreateAppDto, input);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
    stopAtFirstError: true,
  });
  const exception = validationExceptionFactory(errors);
  return exception.getResponse() as {
    message: string;
    code: string;
    errors: Array<{ field: string; message: string }>;
  };
}

describe('validation exception factory', () => {
  test('returns localized messages and structured field details', async () => {
    const body = await validationBody({
      name: '',
      slug: 'Bad Slug',
      url: 'ftp://example.com',
      categoryId: 'bad',
      extra: 'x',
    });

    expect(body.code).toBe('VALIDATION_ERROR');
    expect(body.message).toContain('不支持的字段：extra');
    expect(body.message).toContain('应用中文名称长度需为 1–100 个字符');
    expect(body.message).toContain('应用英文名称只能包含小写字母、数字和连字符');
    expect(body.message).toContain('应用访问地址必须是有效的 http 或 https 地址');
    expect(body.message).toContain('分类标识必须是有效的 UUID');
    expect(body.errors).toEqual(
      expect.arrayContaining([
        { field: 'extra', message: '不支持的字段：extra' },
        { field: 'url', message: '应用访问地址必须是有效的 http 或 https 地址' },
      ]),
    );
  });

  test('keeps the original error when it has no localized constraints', () => {
    const errors: ValidationError[] = [
      { property: 'field', constraints: { custom: '字段内容不合法' } },
    ];
    const exception = validationExceptionFactory(errors);
    const body = exception.getResponse() as {
      message: string;
      errors: Array<{ field: string; message: string }>;
    };
    expect(body.message).toBe('字段内容不合法');
    expect(body.errors).toEqual([{ field: 'field', message: '字段内容不合法' }]);
  });
});
