import { Type, Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../../../common/dto/pagination.dto';

export const ACCESS_LEVELS = ['VIEW', 'EDIT', 'MANAGE'] as const;
export type AppAccessLevelDto = (typeof ACCESS_LEVELS)[number];

const SLUG_MESSAGE = '应用英文名称只能包含小写字母、数字和连字符，且必须以字母开头';
const CATEGORY_COLORS = ['#ED4B50', '#228BE6', '#12B886', '#F08C00', '#7950F2', '#868E96'];
const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export class AppQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID('4', { message: '分类标识必须是有效的 UUID' })
  categoryId?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean({ message: '收藏筛选必须是 true 或 false' })
  favorite?: boolean;
}

export class AppHealthCheckConfigDto {
  @IsBoolean({ message: '健康检查开关必须是布尔值' })
  enabled!: boolean;

  @IsOptional()
  @IsString({ message: '健康检查路径必须是文本' })
  @MaxLength(200, { message: '健康检查路径最多 200 个字符' })
  @Matches(/^\//, { message: '健康检查路径必须以 / 开头' })
  path?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '超时时间必须是整数毫秒' })
  @Min(500, { message: '超时时间不能小于 500 毫秒' })
  @Max(10_000, { message: '超时时间不能大于 10000 毫秒' })
  timeoutMs?: number;
}

export class CreateAppDto {
  @IsString({ message: '应用中文名称不能为空，且必须是文本' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(1, 100, { message: '应用中文名称长度需为 1–100 个字符' })
  name!: string;

  @IsString({ message: '应用英文名称不能为空，且必须是文本' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @Length(2, 48, { message: '应用英文名称长度需为 2–48 个字符' })
  @Matches(/^[a-z][a-z0-9-]+$/, { message: SLUG_MESSAGE })
  slug!: string;

  @IsOptional()
  @IsString({ message: '应用描述必须是文本' })
  @MaxLength(500, { message: '应用描述最多 500 个字符' })
  description?: string | null;

  @IsUrl(
    { require_protocol: true, protocols: ['http', 'https'] },
    { message: '应用访问地址必须是有效的 http 或 https 地址' },
  )
  @MaxLength(2000, { message: '应用访问地址最多 2000 个字符' })
  url!: string;

  @IsOptional()
  @IsString({ message: '应用图标地址必须是文本' })
  @MaxLength(60, { message: '应用图标地址最多 60 个字符' })
  icon?: string;

  @IsOptional()
  @IsUUID('4', { message: '图标标识必须是有效的 UUID' })
  iconId?: string | null;

  @IsOptional()
  @ValidateNested({ message: '健康检查配置格式不正确' })
  @Type(() => AppHealthCheckConfigDto)
  healthCheckConfig?: AppHealthCheckConfigDto | null;

  @IsOptional()
  @IsUUID('4', { message: '分类标识必须是有效的 UUID' })
  categoryId?: string | null;
}

export class UpdateAppDto {
  @IsOptional()
  @IsString({ message: '应用中文名称必须是文本' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(1, 100, { message: '应用中文名称长度需为 1–100 个字符' })
  name?: string;

  @IsOptional()
  @IsString({ message: '应用英文名称必须是文本' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @Length(2, 48, { message: '应用英文名称长度需为 2–48 个字符' })
  @Matches(/^[a-z][a-z0-9-]+$/, { message: SLUG_MESSAGE })
  slug?: string;

  @IsOptional()
  @IsString({ message: '应用描述必须是文本' })
  @MaxLength(500, { message: '应用描述最多 500 个字符' })
  description?: string | null;

  @IsOptional()
  @IsUrl(
    { require_protocol: true, protocols: ['http', 'https'] },
    { message: '应用访问地址必须是有效的 http 或 https 地址' },
  )
  @MaxLength(2000, { message: '应用访问地址最多 2000 个字符' })
  url?: string;

  @IsOptional()
  @IsString({ message: '应用图标地址必须是文本' })
  @MaxLength(60, { message: '应用图标地址最多 60 个字符' })
  icon?: string;

  @IsOptional()
  @IsUUID('4', { message: '图标标识必须是有效的 UUID' })
  iconId?: string | null;

  @IsOptional()
  @ValidateNested({ message: '健康检查配置格式不正确' })
  @Type(() => AppHealthCheckConfigDto)
  healthCheckConfig?: AppHealthCheckConfigDto | null;

  @IsOptional()
  @IsUUID('4', { message: '分类标识必须是有效的 UUID' })
  categoryId?: string | null;
}

export class AppAccessGrantDto {
  @IsUUID('4', { message: '授权群组标识必须是有效的 UUID' })
  groupId!: string;

  @IsIn(ACCESS_LEVELS, {
    message: '访问级别只能是 VIEW、EDIT、MANAGE 之一',
  })
  level!: AppAccessLevelDto;
}

export class SetAppAccessDto {
  @IsArray({ message: '授权列表必须是数组' })
  @ArrayMaxSize(200, { message: '授权列表最多允许 200 项' })
  @ArrayUnique((item: AppAccessGrantDto) => item.groupId, {
    message: '授权列表中的群组不能包含重复项',
  })
  @ValidateNested({ each: true, message: '授权列表格式不正确' })
  @Type(() => AppAccessGrantDto)
  grants!: AppAccessGrantDto[];
}

export class TransferAppOwnerDto {
  @IsUUID('4', { message: '新所有者标识必须是有效的 UUID' })
  ownerId!: string;
}

export class CreateCategoryDto {
  @IsString({ message: '分类名称不能为空，且必须是文本' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(1, 60, { message: '分类名称长度需为 1–60 个字符' })
  name!: string;

  @IsOptional()
  @IsString({ message: '分类颜色必须是文本' })
  @IsIn(CATEGORY_COLORS, { message: '分类颜色只能从预设颜色中选择' })
  color?: string;
}

export class UpdateCategoryDto {
  @IsOptional()
  @IsString({ message: '分类名称必须是文本' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(1, 60, { message: '分类名称长度需为 1–60 个字符' })
  name?: string;

  @IsOptional()
  @IsString({ message: '分类颜色必须是文本' })
  @Matches(COLOR_PATTERN, { message: '分类颜色必须是 #RRGGBB 格式' })
  color?: string;
}
