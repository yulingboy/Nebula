import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { PaginationQueryDto } from '../../../../common/dto/pagination.dto';
import { vmsg } from '../../../../common/validation/messages';

export class SessionQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID('4', { message: vmsg.uuid('用户标识') })
  userId?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean({ message: vmsg.boolean('会话活跃状态') })
  active?: boolean;
}
