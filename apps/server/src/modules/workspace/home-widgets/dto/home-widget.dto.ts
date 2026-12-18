import {
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export const HOME_WIDGET_TYPES = [
  'clock',
  'calendar',
  'note',
  'quick-links',
  'system-overview',
] as const;

export type HomeWidgetType = (typeof HOME_WIDGET_TYPES)[number];

export class CreateHomeWidgetDto {
  @IsIn(HOME_WIDGET_TYPES, {
    message: '小组件类型只能是 clock、calendar、note、quick-links、system-overview 之一',
  })
  type!: HomeWidgetType;

  @IsOptional()
  @IsString({ message: '小组件标题必须是文本' })
  @MaxLength(80, { message: '小组件标题最多 80 个字符' })
  title?: string;

  @IsOptional()
  @IsObject({ message: '小组件配置必须是对象' })
  config?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean({ message: '启用状态必须是 true 或 false' })
  enabled?: boolean;

  @IsOptional()
  @IsInt({ message: '排序值必须是整数' })
  @Min(0, { message: '排序值不能小于 0' })
  sortOrder?: number;
}

export class UpdateHomeWidgetDto {
  @IsOptional()
  @IsIn(HOME_WIDGET_TYPES, {
    message: '小组件类型只能是 clock、calendar、note、quick-links、system-overview 之一',
  })
  type?: HomeWidgetType;

  @IsOptional()
  @IsString({ message: '小组件标题必须是文本' })
  @MaxLength(80, { message: '小组件标题最多 80 个字符' })
  title?: string;

  @IsOptional()
  @IsObject({ message: '小组件配置必须是对象' })
  config?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean({ message: '启用状态必须是 true 或 false' })
  enabled?: boolean;

  @IsOptional()
  @IsInt({ message: '排序值必须是整数' })
  @Min(0, { message: '排序值不能小于 0' })
  sortOrder?: number;
}
