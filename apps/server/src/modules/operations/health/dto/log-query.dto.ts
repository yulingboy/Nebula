import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { vmsg } from '../../../../common/validation/messages';

const LOG_LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'];

export class SystemLogQueryDto {
  @IsOptional()
  @IsIn(LOG_LEVELS, { message: vmsg.oneOf('日志级别', LOG_LEVELS) })
  level?: string;

  @IsOptional()
  @IsString({ message: vmsg.text('日志搜索关键词') })
  @MaxLength(100, { message: vmsg.maxLength('日志搜索关键词', 100) })
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: vmsg.int('返回条数') })
  @Min(1, { message: vmsg.min('返回条数', 1) })
  @Max(300, { message: vmsg.max('返回条数', 300) })
  limit = 100;
}
