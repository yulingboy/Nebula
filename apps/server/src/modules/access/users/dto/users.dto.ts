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
  @IsIn(['active', 'disabled'], {
    message: '用户状态只能是 active、disabled 之一',
  })
  status?: 'active' | 'disabled';

  @IsOptional()
  @IsUUID('4', { message: '群组标识必须是有效的 UUID' })
  groupId?: string;
}

export class UpdateUserDto {
  @IsOptional()
  @IsString({ message: '用户名称必须是文本' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(2, 80, { message: '用户名称长度需为 2–80 个字符' })
  name?: string;

  @IsOptional()
  @IsBoolean({ message: '禁用状态必须是 true 或 false' })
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
  @IsString({ message: '用户名称不能为空，且必须是文本' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(2, 80, { message: '用户名称长度需为 2–80 个字符' })
  name!: string;

  @IsEmail({}, { message: '邮箱格式不正确，请输入有效邮箱' })
  @MaxLength(254, { message: '邮箱最多 254 个字符' })
  email!: string;

  @IsString({ message: '密码不能为空，且必须是文本' })
  @Length(10, 128, { message: '密码长度需为 10–128 个字符' })
  password!: string;
}

export class UserIdParamDto {
  @Type(() => String)
  @IsUUID('4', { message: '用户标识必须是有效的 UUID' })
  id!: string;
}
