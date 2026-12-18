import { Type, Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../../../common/dto/pagination.dto';
import { vmsg } from '../../../../common/validation/messages';

export const ACCESS_LEVELS = ['VIEW', 'EDIT', 'MANAGE'] as const;
export type AppAccessLevelDto = (typeof ACCESS_LEVELS)[number];

const SLUG_MESSAGE = '应用英文名称只能包含小写字母、数字和连字符，且必须以字母开头';
const CATEGORY_COLORS = ['#ED4B50', '#228BE6', '#12B886', '#F08C00', '#7950F2', '#868E96'];
const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export class AppQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID('4', { message: vmsg.uuid('分类标识') })
  categoryId?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean({ message: vmsg.boolean('收藏筛选') })
  favorite?: boolean;
}

export class CreateAppDto {
  @IsString({ message: vmsg.requiredText('应用中文名称') })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(1, 100, { message: vmsg.length('应用中文名称', 1, 100) })
  name!: string;

  @IsString({ message: vmsg.requiredText('应用英文名称') })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @Length(2, 48, { message: vmsg.length('应用英文名称', 2, 48) })
  @Matches(/^[a-z][a-z0-9-]+$/, { message: SLUG_MESSAGE })
  slug!: string;

  @IsOptional()
  @IsString({ message: vmsg.text('应用描述') })
  @MaxLength(500, { message: vmsg.maxLength('应用描述', 500) })
  description?: string | null;

  @IsUrl(
    { require_protocol: true, protocols: ['http', 'https'] },
    { message: vmsg.url('应用访问地址') },
  )
  @MaxLength(2000, { message: vmsg.maxLength('应用访问地址', 2000) })
  url!: string;

  @IsOptional()
  @IsString({ message: vmsg.text('应用图标地址') })
  @MaxLength(60, { message: vmsg.maxLength('应用图标地址', 60) })
  icon?: string;

  @IsOptional()
  @IsUUID('4', { message: vmsg.uuid('分类标识') })
  categoryId?: string | null;
}

export class UpdateAppDto {
  @IsOptional()
  @IsString({ message: vmsg.text('应用中文名称') })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(1, 100, { message: vmsg.length('应用中文名称', 1, 100) })
  name?: string;

  @IsOptional()
  @IsString({ message: vmsg.text('应用英文名称') })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @Length(2, 48, { message: vmsg.length('应用英文名称', 2, 48) })
  @Matches(/^[a-z][a-z0-9-]+$/, { message: SLUG_MESSAGE })
  slug?: string;

  @IsOptional()
  @IsString({ message: vmsg.text('应用描述') })
  @MaxLength(500, { message: vmsg.maxLength('应用描述', 500) })
  description?: string | null;

  @IsOptional()
  @IsUrl(
    { require_protocol: true, protocols: ['http', 'https'] },
    { message: vmsg.url('应用访问地址') },
  )
  @MaxLength(2000, { message: vmsg.maxLength('应用访问地址', 2000) })
  url?: string;

  @IsOptional()
  @IsString({ message: vmsg.text('应用图标地址') })
  @MaxLength(60, { message: vmsg.maxLength('应用图标地址', 60) })
  icon?: string;

  @IsOptional()
  @IsUUID('4', { message: vmsg.uuid('分类标识') })
  categoryId?: string | null;
}

export class AppAccessGrantDto {
  @IsUUID('4', { message: vmsg.uuid('授权群组标识') })
  groupId!: string;

  @IsIn(ACCESS_LEVELS, {
    message: vmsg.oneOf('访问级别', ACCESS_LEVELS),
  })
  level!: AppAccessLevelDto;
}

export class SetAppAccessDto {
  @IsArray({ message: vmsg.array('授权列表') })
  @ArrayMaxSize(200, { message: vmsg.arrayMaxSize('授权列表', 200) })
  @ArrayUnique((item: AppAccessGrantDto) => item.groupId, {
    message: vmsg.arrayUnique('授权列表中的群组'),
  })
  @ValidateNested({ each: true, message: vmsg.nested('授权列表') })
  @Type(() => AppAccessGrantDto)
  grants!: AppAccessGrantDto[];
}

export class TransferAppOwnerDto {
  @IsUUID('4', { message: vmsg.uuid('新所有者标识') })
  ownerId!: string;
}

export class CreateCategoryDto {
  @IsString({ message: vmsg.requiredText('分类名称') })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(1, 60, { message: vmsg.length('分类名称', 1, 60) })
  name!: string;

  @IsOptional()
  @IsString({ message: vmsg.text('分类颜色') })
  @IsIn(CATEGORY_COLORS, { message: '分类颜色只能从预设颜色中选择' })
  color?: string;
}

export class UpdateCategoryDto {
  @IsOptional()
  @IsString({ message: vmsg.text('分类名称') })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(1, 60, { message: vmsg.length('分类名称', 1, 60) })
  name?: string;

  @IsOptional()
  @IsString({ message: vmsg.text('分类颜色') })
  @Matches(COLOR_PATTERN, { message: '分类颜色必须是 #RRGGBB 格式' })
  color?: string;
}
