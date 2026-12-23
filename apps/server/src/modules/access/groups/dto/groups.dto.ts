import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayUnique,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';

const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const PERMISSION_ID_PATTERN = /^[a-z][a-z0-9-]*(?::[a-z][a-z0-9-]*){1,2}$/;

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
  @ArrayUnique({ message: '群组权限不能包含重复项' })
  @IsString({ each: true, message: '群组权限标识必须是文本' })
  @Matches(PERMISSION_ID_PATTERN, { each: true, message: '群组权限标识格式不正确' })
  permissions?: string[];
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

class AccessVersionDto {
  @ApiProperty({ type: String, description: '群组列表中的 memberVersion 或 permissionVersion' })
  @Matches(/^[a-f0-9]{64}$/, { message: '请重新加载群组后再保存' })
  version!: string;
}

export class ChangeGroupMembersDto extends AccessVersionDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  added!: string[];

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  removed!: string[];
}

export class SetGroupMembersDto extends AccessVersionDto {
  @ApiProperty({ type: [String] })
  @IsArray({ message: '成员列表必须是数组' })
  @ArrayUnique({ message: '成员列表不能包含重复项' })
  @IsUUID('4', { each: true, message: '成员标识必须是有效的 UUID' })
  userIds!: string[];
}

export class SetGroupPermissionsDto extends AccessVersionDto {
  @ApiProperty({ type: [String] })
  @IsArray({ message: '权限列表必须是数组' })
  @ArrayUnique({ message: '权限列表不能包含重复项' })
  @IsString({ each: true, message: '权限标识必须是文本' })
  @Matches(PERMISSION_ID_PATTERN, { each: true, message: '权限标识格式不正确' })
  permissions!: string[];
}
