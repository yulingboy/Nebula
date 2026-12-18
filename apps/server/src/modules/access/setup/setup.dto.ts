import { IsEmail, IsString, Length, MaxLength, MinLength } from 'class-validator';

export class InitializeSetupDto {
  @IsString({ message: '初始化令牌不能为空，且必须是文本' })
  @Length(16, 256, { message: '初始化令牌长度需为 16–256 个字符' })
  token!: string;

  @IsString({ message: '管理员名称不能为空，且必须是文本' })
  @Length(2, 80, { message: '管理员名称长度需为 2–80 个字符' })
  name!: string;

  @IsEmail({}, { message: '邮箱格式不正确，请输入有效邮箱' })
  @MaxLength(200, { message: '邮箱最多 200 个字符' })
  email!: string;

  @IsString({ message: '密码不能为空，且必须是文本' })
  @MinLength(10, { message: '密码至少 10 个字符' })
  @MaxLength(128, { message: '密码最多 128 个字符' })
  password!: string;
}
