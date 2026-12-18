import { Transform } from 'class-transformer';
import {
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { FRAMEWORK_APP_KEY } from '@workspace/contracts';

const PART_PATTERN = /^[a-z][a-z0-9-]*$/;

export class CreateAppPermissionPointDto {
  @ValidateIf((_, value) => value !== FRAMEWORK_APP_KEY)
  @IsUUID('4', { message: '应用 ID 必须是有效的 UUID，或框架固定标识' })
  appId!: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsString({ message: '模块标识不能为空，且必须是文本' })
  @Length(1, 30, { message: '模块标识长度需为 1–30 个字符' })
  @Matches(PART_PATTERN, {
    message: '模块标识只能包含小写字母、数字和连字符，且必须以字母开头',
  })
  module!: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsString({ message: '权限点标识不能为空，且必须是文本' })
  @Length(1, 30, { message: '权限点标识长度需为 1–30 个字符' })
  @Matches(PART_PATTERN, {
    message: '权限点标识只能包含小写字母、数字和连字符，且必须以字母开头',
  })
  permission!: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: '权限点名称不能为空，且必须是文本' })
  @Length(1, 60, { message: '权限点名称长度需为 1–60 个字符' })
  name!: string;

  @IsOptional()
  @IsString({ message: '权限点描述必须是文本' })
  @MaxLength(300, { message: '权限点描述最多 300 个字符' })
  description?: string | null;
}

export class UpdateAppPermissionPointDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: '权限点名称必须是文本' })
  @Length(1, 60, { message: '权限点名称长度需为 1–60 个字符' })
  name?: string;

  @IsOptional()
  @IsString({ message: '权限点描述必须是文本' })
  @MaxLength(300, { message: '权限点描述最多 300 个字符' })
  description?: string | null;
}
