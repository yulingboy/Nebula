import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

const LOG_LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'];

export class SystemLogQueryDto {
  @IsOptional()
  @IsIn(LOG_LEVELS, { message: '日志级别只能是 trace、debug、info、warn、error、fatal 之一' })
  level?: string;

  @IsOptional()
  @IsString({ message: '日志搜索关键词必须是文本' })
  @MaxLength(100, { message: '日志搜索关键词最多 100 个字符' })
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '返回条数必须是整数' })
  @Min(1, { message: '返回条数不能小于 1' })
  @Max(300, { message: '返回条数不能大于 300' })
  limit = 100;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  before?: number;
}
