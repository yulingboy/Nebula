import { IsObject } from 'class-validator';
import { vmsg } from '../../../../common/validation/messages';

export class UpdateSettingsDto {
  @IsObject({ message: vmsg.object('设置内容') })
  values!: Record<string, unknown>;
}
