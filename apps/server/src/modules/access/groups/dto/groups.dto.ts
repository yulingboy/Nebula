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
  @IsString({ message: '群组名称不能为空，且必须是文本' })
  @Length(2, 60, { message: '群组名称长度需为 2–60 个字符' })
  name!: string;

  @IsOptional()
  @IsString({ message: '群组描述必须是文本' })
  @MaxLength(300, { message: '群组描述最多 300 个字符' })
  description?: string;

  @IsOptional()
  @IsString({ message: '群组颜色必须是文本' })
  @Matches(COLOR_PATTERN, { message: '群组颜色必须是 #RRGGBB 格式' })
  color?: string;

  @IsOptional()
  @IsArray({ message: '群组权限必须是数组' })
  @ArrayMaxSize(100, { message: '群组权限最多允许 100 项' })
  @ArrayUnique({ message: '群组权限不能包含重复项' })
  @IsIn([...ALL_PERMISSION_IDS], {
    each: true,
    message: '群组权限包含无效项，请从权限列表中选择',
  })
  permissions?: PermissionId[];
}

export class UpdateGroupDto {
  @IsOptional()
  @IsString({ message: '群组名称必须是文本' })
  @Length(2, 60, { message: '群组名称长度需为 2–60 个字符' })
  name?: string;

  @IsOptional()
  @IsString({ message: '群组描述必须是文本' })
  @MaxLength(300, { message: '群组描述最多 300 个字符' })
  description?: string;

  @IsOptional()
  @IsString({ message: '群组颜色必须是文本' })
  @Matches(COLOR_PATTERN, { message: '群组颜色必须是 #RRGGBB 格式' })
  color?: string;
}

export class SetGroupMembersDto {
  @IsArray({ message: '成员列表必须是数组' })
  @ArrayMaxSize(1000, { message: '成员列表最多允许 1000 项' })
  @ArrayUnique({ message: '成员列表不能包含重复项' })
  @IsUUID('4', { each: true, message: '成员标识必须是有效的 UUID' })
  userIds!: string[];
}

export class SetGroupPermissionsDto {
  @IsArray({ message: '权限列表必须是数组' })
  @ArrayMaxSize(100, { message: '权限列表最多允许 100 项' })
  @ArrayUnique({ message: '权限列表不能包含重复项' })
  @IsIn([...ALL_PERMISSION_IDS], {
    each: true,
    message: '权限列表包含无效项，请从权限列表中选择',
  })
  permissions!: PermissionId[];
}
