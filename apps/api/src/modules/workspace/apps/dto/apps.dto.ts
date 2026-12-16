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
  @Length(1, 100)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(2000)
  url!: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  icon?: string;

  @IsOptional()
  @IsUUID('4')
  categoryId?: string;
}

export class UpdateAppDto {
  @IsOptional()
  @IsString()
  @Length(1, 100)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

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
  categoryId?: string;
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

export class CreateCategoryDto {
  @IsString()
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
  @Length(1, 60)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(7)
  color?: string;
}
