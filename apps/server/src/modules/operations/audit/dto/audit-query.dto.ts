import { IsDateString, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../../common/dto/pagination.dto';

export class AuditQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString({ message: '操作类型必须是文本' })
  @MaxLength(100, { message: '操作类型最多 100 个字符' })
  action?: string;

  @IsOptional()
  @IsString({ message: '资源类型必须是文本' })
  @MaxLength(60, { message: '资源类型最多 60 个字符' })
  resourceType?: string;

  @IsOptional()
  @IsIn(['SUCCESS', 'FAILURE', 'DENIED'], {
    message: '审计状态只能是 SUCCESS、FAILURE、DENIED 之一',
  })
  status?: 'SUCCESS' | 'FAILURE' | 'DENIED';

  @IsOptional()
  @IsString({ message: '操作者标识必须是文本' })
  @MaxLength(100, { message: '操作者标识最多 100 个字符' })
  actorId?: string;

  @IsOptional()
  @IsDateString({}, { message: '开始时间必须是有效的日期时间' })
  from?: string;

  @IsOptional()
  @IsDateString({}, { message: '结束时间必须是有效的日期时间' })
  to?: string;
}
