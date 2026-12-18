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
import { vmsg } from '../../../../common/validation/messages';

const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export class CreateGroupDto {
  @IsString({ message: vmsg.requiredText('群组名称') })
  @Length(2, 60, { message: vmsg.length('群组名称', 2, 60) })
  name!: string;

  @IsOptional()
  @IsString({ message: vmsg.text('群组描述') })
  @MaxLength(300, { message: vmsg.maxLength('群组描述', 300) })
  description?: string;

  @IsOptional()
  @IsString({ message: vmsg.text('群组颜色') })
  @Matches(COLOR_PATTERN, { message: '群组颜色必须是 #RRGGBB 格式' })
  color?: string;

  @IsOptional()
  @IsArray({ message: vmsg.array('群组权限') })
  @ArrayMaxSize(100, { message: vmsg.arrayMaxSize('群组权限', 100) })
  @ArrayUnique({ message: vmsg.arrayUnique('群组权限') })
  @IsIn([...ALL_PERMISSION_IDS], {
    each: true,
    message: '群组权限包含无效项，请从权限列表中选择',
  })
  permissions?: PermissionId[];
}

export class UpdateGroupDto {
  @IsOptional()
  @IsString({ message: vmsg.text('群组名称') })
  @Length(2, 60, { message: vmsg.length('群组名称', 2, 60) })
  name?: string;

  @IsOptional()
  @IsString({ message: vmsg.text('群组描述') })
  @MaxLength(300, { message: vmsg.maxLength('群组描述', 300) })
  description?: string;

  @IsOptional()
  @IsString({ message: vmsg.text('群组颜色') })
  @Matches(COLOR_PATTERN, { message: '群组颜色必须是 #RRGGBB 格式' })
  color?: string;
}

export class SetGroupMembersDto {
  @IsArray({ message: vmsg.array('成员列表') })
  @ArrayMaxSize(1000, { message: vmsg.arrayMaxSize('成员列表', 1000) })
  @ArrayUnique({ message: vmsg.arrayUnique('成员列表') })
  @IsUUID('4', { each: true, message: vmsg.uuid('成员标识') })
  userIds!: string[];
}

export class SetGroupPermissionsDto {
  @IsArray({ message: vmsg.array('权限列表') })
  @ArrayMaxSize(100, { message: vmsg.arrayMaxSize('权限列表', 100) })
  @ArrayUnique({ message: vmsg.arrayUnique('权限列表') })
  @IsIn([...ALL_PERMISSION_IDS], {
    each: true,
    message: '权限列表包含无效项，请从权限列表中选择',
  })
  permissions!: PermissionId[];
}
