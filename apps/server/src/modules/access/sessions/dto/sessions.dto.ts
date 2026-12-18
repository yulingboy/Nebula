import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { PaginationQueryDto } from '../../../../common/dto/pagination.dto';

export class SessionQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID('4', { message: '用户标识必须是有效的 UUID' })
  userId?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean({ message: '会话活跃状态必须是 true 或 false' })
  active?: boolean;
}
