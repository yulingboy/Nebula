import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  Validate,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';

@ValidatorConstraint({ name: 'searchUrlTemplate', async: false })
class SearchUrlTemplateConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (typeof value !== 'string') return false;
    if (!value.includes('{query}')) return false;
    try {
      const parsed = new URL(value.replaceAll('{query}', 'test'));
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  defaultMessage(): string {
    return '搜索 URL 模板必须是有效的 http/https 地址，且包含 {query} 占位符';
  }
}

export class CreateSearchEngineDto {
  @IsString({ message: '搜索引擎名称不能为空，且必须是文本' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(1, 60, { message: '搜索引擎名称长度需为 1–60 个字符' })
  name!: string;

  @IsString({ message: '搜索 URL 模板不能为空，且必须是文本' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MaxLength(500, { message: '搜索 URL 模板最多 500 个字符' })
  @Validate(SearchUrlTemplateConstraint)
  urlTemplate!: string;

  @IsOptional()
  @IsString({ message: '图标标识必须是文本' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MaxLength(120, { message: '图标标识最多 120 个字符' })
  @Matches(/^$|^[a-zA-Z0-9._:/-]+$/, { message: '图标标识包含不支持的字符' })
  icon?: string | null;

  @IsOptional()
  @IsBoolean({ message: '默认状态必须是布尔值' })
  isDefault?: boolean;
}

export class UpdateSearchEngineDto {
  @IsOptional()
  @IsString({ message: '搜索引擎名称必须是文本' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(1, 60, { message: '搜索引擎名称长度需为 1–60 个字符' })
  name?: string;

  @IsOptional()
  @IsString({ message: '搜索 URL 模板必须是文本' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MaxLength(500, { message: '搜索 URL 模板最多 500 个字符' })
  @Validate(SearchUrlTemplateConstraint)
  urlTemplate?: string;

  @IsOptional()
  @IsString({ message: '图标标识必须是文本' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MaxLength(120, { message: '图标标识最多 120 个字符' })
  @Matches(/^$|^[a-zA-Z0-9._:/-]+$/, { message: '图标标识包含不支持的字符' })
  icon?: string | null;

  @IsOptional()
  @IsBoolean({ message: '默认状态必须是布尔值' })
  isDefault?: boolean;
}
