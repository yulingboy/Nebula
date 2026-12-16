import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { ALL_PERMISSION_IDS, type PermissionId } from '@workspace/permissions';

const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export class CreateGroupDto {
  @IsString()
  @Length(2, 60)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;

  @IsOptional()
  @IsString()
  @Matches(COLOR_PATTERN, { message: 'color 必须是 #RRGGBB 格式' })
  color?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsIn([...ALL_PERMISSION_IDS], { each: true })
  permissions?: PermissionId[];
}

export class UpdateGroupDto {
  @IsOptional()
  @IsString()
  @Length(2, 60)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;

  @IsOptional()
  @IsString()
  @Matches(COLOR_PATTERN, { message: 'color 必须是 #RRGGBB 格式' })
  color?: string;
}

export class SetGroupMembersDto {
  @IsArray()
  @ArrayMaxSize(1000)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  userIds!: string[];
}

export class SetGroupPermissionsDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsIn([...ALL_PERMISSION_IDS], { each: true })
  permissions!: PermissionId[];
}
