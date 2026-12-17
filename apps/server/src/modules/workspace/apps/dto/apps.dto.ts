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

export const ACCESS_LEVELS = ['VIEW', 'EDIT', 'MANAGE'] as const;
export type AppAccessLevelDto = (typeof ACCESS_LEVELS)[number];

export class AppQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID('4')
  categoryId?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean()
  favorite?: boolean;
}

export class CreateAppDto {
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(1, 100)
  name!: string;

  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @Length(2, 48)
  @Matches(/^[a-z][a-z0-9-]+$/, {
    message: '英文标识只能包含小写字母、数字和连字符，且必须以字母开头',
  })
  slug!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(2000)
  url!: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  icon?: string;

  @IsOptional()
  @IsUUID('4')
  categoryId?: string | null;
}

export class UpdateAppDto {
  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(1, 100)
  name?: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @Length(2, 48)
  @Matches(/^[a-z][a-z0-9-]+$/, {
    message: '英文标识只能包含小写字母、数字和连字符，且必须以字母开头',
  })
  slug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsOptional()
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(2000)
  url?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  icon?: string;

  @IsOptional()
  @IsUUID('4')
  categoryId?: string | null;
}

export class AppAccessGrantDto {
  @IsUUID('4')
  groupId!: string;

  @IsIn(ACCESS_LEVELS)
  level!: AppAccessLevelDto;
}

export class SetAppAccessDto {
  @IsArray()
  @ArrayMaxSize(200)
  @ArrayUnique((item: AppAccessGrantDto) => item.groupId)
  @ValidateNested({ each: true })
  @Type(() => AppAccessGrantDto)
  grants!: AppAccessGrantDto[];
}

export class TransferAppOwnerDto {
  @IsUUID('4')
  ownerId!: string;
}

export class CreateCategoryDto {
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(1, 60)
  name!: string;

  @IsOptional()
  @IsString()
  @IsIn(['#ED4B50', '#228BE6', '#12B886', '#F08C00', '#7950F2', '#868E96'])
  color?: string;
}

export class UpdateCategoryDto {
  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(1, 60)
  name?: string;

  @IsOptional()
  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/, { message: 'color 必须是 #RRGGBB 格式' })
  color?: string;
}
