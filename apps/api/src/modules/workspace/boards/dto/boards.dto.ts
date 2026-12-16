import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../../../common/dto/pagination.dto';

export const BOARD_ACCESS_LEVELS = ['VIEW', 'EDIT', 'MANAGE'] as const;
export type BoardAccessLevelDto = (typeof BOARD_ACCESS_LEVELS)[number];

export class BoardQueryDto extends PaginationQueryDto {}

export class CreateBoardDto {
  @IsString()
  @Length(1, 100)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  @Length(1, 80)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'slug 只能包含小写字母、数字和连字符',
  })
  slug?: string;

  @IsOptional()
  @IsIn(['PRIVATE', 'PUBLIC'])
  visibility?: 'PRIVATE' | 'PUBLIC';
}

export class UpdateBoardDto {
  @IsOptional()
  @IsString()
  @Length(1, 100)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  @Length(1, 80)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'slug 只能包含小写字母、数字和连字符',
  })
  slug?: string;

  @IsOptional()
  @IsIn(['PRIVATE', 'PUBLIC'])
  visibility?: 'PRIVATE' | 'PUBLIC';
}

export class BoardAccessGrantDto {
  @IsUUID('4')
  groupId!: string;

  @IsIn(BOARD_ACCESS_LEVELS)
  level!: BoardAccessLevelDto;
}

export class SetBoardAccessDto {
  @IsArray()
  @ArrayMaxSize(200)
  @ArrayUnique((item: BoardAccessGrantDto) => item.groupId)
  @ValidateNested({ each: true })
  @Type(() => BoardAccessGrantDto)
  grants!: BoardAccessGrantDto[];
}

export class SaveBoardLayoutDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  revision!: number;

  @IsObject()
  breakpoints!: Record<string, unknown>;
}

export class CreateWidgetDto {
  @IsString()
  @Length(1, 60)
  type!: string;

  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;
}

export class UpdateWidgetDto {
  @IsObject()
  config!: Record<string, unknown>;
}
