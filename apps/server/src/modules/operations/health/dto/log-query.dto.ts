import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class SystemLogQueryDto {
  @IsOptional()
  @IsIn(['trace', 'debug', 'info', 'warn', 'error', 'fatal'])
  level?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(300)
  limit = 100;
}
