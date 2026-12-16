import { IsEmail, IsString, Length, MaxLength, MinLength } from 'class-validator';

export class InitializeSetupDto {
  @IsString()
  @Length(16, 256)
  token!: string;

  @IsString()
  @Length(2, 80)
  name!: string;

  @IsEmail()
  @MaxLength(200)
  email!: string;

  @IsString()
  @MinLength(10)
  @MaxLength(128)
  password!: string;
}
