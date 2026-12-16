import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator';
import { PaginationQueryDto } from '../../../../common/dto/pagination.dto';

export class UserQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(['active', 'disabled'])
  status?: 'active' | 'disabled';

  @IsOptional()
  @IsUUID('4')
  groupId?: string;
}

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @Length(2, 80)
  name?: string;

  @IsOptional()
  @IsBoolean()
  disabled?: boolean;
}

export class UserIdParamDto {
  @Type(() => String)
  @IsUUID('4')
  id!: string;
}
