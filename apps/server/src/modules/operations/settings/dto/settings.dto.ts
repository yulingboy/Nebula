import { IsObject } from 'class-validator';

export class UpdateSettingsDto {
  @IsObject({ message: '设置内容必须是对象' })
  values!: Record<string, unknown>;
}
