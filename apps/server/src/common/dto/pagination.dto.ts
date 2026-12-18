import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { vmsg } from '../validation/messages';

export class PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: vmsg.int('页码') })
  @Min(1, { message: vmsg.min('页码', 1) })
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: vmsg.int('每页数量') })
  @Min(1, { message: vmsg.min('每页数量', 1) })
  @Max(100, { message: vmsg.max('每页数量', 100) })
  pageSize = 20;

  @IsOptional()
  @IsString({ message: vmsg.text('搜索关键词') })
  @MaxLength(100, { message: vmsg.maxLength('搜索关键词', 100) })
  search?: string;
}

export function getPagination(page: number, pageSize: number, total: number) {
  return {
    page,
    pageSize,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
  };
}
