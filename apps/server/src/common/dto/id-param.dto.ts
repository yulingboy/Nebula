import { IsUUID } from 'class-validator';
import { vmsg } from '../validation/messages';

export class IdParamDto {
  @IsUUID('4', { message: vmsg.uuid('资源标识') })
  id!: string;
}
