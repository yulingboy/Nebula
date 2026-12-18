import { IsDateString, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../../common/dto/pagination.dto';
import { vmsg } from '../../../../common/validation/messages';

export class AuditQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString({ message: vmsg.text('操作类型') })
  @MaxLength(100, { message: vmsg.maxLength('操作类型', 100) })
  action?: string;

  @IsOptional()
  @IsString({ message: vmsg.text('资源类型') })
  @MaxLength(60, { message: vmsg.maxLength('资源类型', 60) })
  resourceType?: string;

  @IsOptional()
  @IsIn(['SUCCESS', 'FAILURE', 'DENIED'], {
    message: vmsg.oneOf('审计状态', ['SUCCESS', 'FAILURE', 'DENIED']),
  })
  status?: 'SUCCESS' | 'FAILURE' | 'DENIED';

  @IsOptional()
  @IsString({ message: vmsg.text('操作者标识') })
  @MaxLength(100, { message: vmsg.maxLength('操作者标识', 100) })
  actorId?: string;

  @IsOptional()
  @IsDateString({}, { message: vmsg.dateTime('开始时间') })
  from?: string;

  @IsOptional()
  @IsDateString({}, { message: vmsg.dateTime('结束时间') })
  to?: string;
}
