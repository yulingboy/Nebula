import { Transform, Type } from 'class-transformer';
import { DEFAULT_AVATAR_PATHS } from '@workspace/contracts';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../../common/dto/pagination.dto';

export class UserQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(['active', 'disabled'])
  status?: 'active' | 'disabled';

  @IsOptional()
  @IsUUID('4')
  groupId?: string;
}

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(2, 80)
  name?: string;

  @IsOptional()
  @IsBoolean()
  disabled?: boolean;
}

export class UpdateMeDto {
  @IsOptional()
  @IsIn([...DEFAULT_AVATAR_PATHS])
  image?: string | null;
}

export class CreateUserDto {
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(2, 80)
  name!: string;

  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @Length(10, 128)
  password!: string;
}

export class UserIdParamDto {
  @Type(() => String)
  @IsUUID('4')
  id!: string;
}
