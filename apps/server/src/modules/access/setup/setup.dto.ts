import { IsEmail, IsString, Length, MaxLength, MinLength } from 'class-validator';
import { vmsg } from '../../../common/validation/messages';

export class InitializeSetupDto {
  @IsString({ message: vmsg.requiredText('初始化令牌') })
  @Length(16, 256, { message: vmsg.length('初始化令牌', 16, 256) })
  token!: string;

  @IsString({ message: vmsg.requiredText('管理员名称') })
  @Length(2, 80, { message: vmsg.length('管理员名称', 2, 80) })
  name!: string;

  @IsEmail({}, { message: vmsg.email('邮箱') })
  @MaxLength(200, { message: vmsg.maxLength('邮箱', 200) })
  email!: string;

  @IsString({ message: vmsg.requiredText('密码') })
  @MinLength(10, { message: vmsg.minLength('密码', 10) })
  @MaxLength(128, { message: vmsg.maxLength('密码', 128) })
  password!: string;
}
