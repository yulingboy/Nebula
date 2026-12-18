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
import { vmsg } from '../../../../common/validation/messages';

export class UserQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(['active', 'disabled'], {
    message: vmsg.oneOf('用户状态', ['active', 'disabled']),
  })
  status?: 'active' | 'disabled';

  @IsOptional()
  @IsUUID('4', { message: vmsg.uuid('群组标识') })
  groupId?: string;
}

export class UpdateUserDto {
  @IsOptional()
  @IsString({ message: vmsg.text('用户名称') })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(2, 80, { message: vmsg.length('用户名称', 2, 80) })
  name?: string;

  @IsOptional()
  @IsBoolean({ message: vmsg.boolean('禁用状态') })
  disabled?: boolean;
}

export class UpdateMeDto {
  @IsOptional()
  @IsIn([...DEFAULT_AVATAR_PATHS], {
    message: '头像必须是系统内置的头像路径',
  })
  image?: string | null;
}

export class CreateUserDto {
  @IsString({ message: vmsg.requiredText('用户名称') })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(2, 80, { message: vmsg.length('用户名称', 2, 80) })
  name!: string;

  @IsEmail({}, { message: vmsg.email('邮箱') })
  @MaxLength(254, { message: vmsg.maxLength('邮箱', 254) })
  email!: string;

  @IsString({ message: vmsg.requiredText('密码') })
  @Length(10, 128, { message: vmsg.length('密码', 10, 128) })
  password!: string;
}

export class UserIdParamDto {
  @Type(() => String)
  @IsUUID('4', { message: vmsg.uuid('用户标识') })
  id!: string;
}
