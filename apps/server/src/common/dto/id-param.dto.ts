import { IsUUID } from 'class-validator';

export class IdParamDto {
  @IsUUID('4', { message: '资源标识必须是有效的 UUID' })
  id!: string;
}
