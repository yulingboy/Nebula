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
import { vmsg } from '../../../../common/validation/messages';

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
    message: vmsg.oneOf('小组件类型', HOME_WIDGET_TYPES),
  })
  type!: HomeWidgetType;

  @IsOptional()
  @IsString({ message: vmsg.text('小组件标题') })
  @MaxLength(80, { message: vmsg.maxLength('小组件标题', 80) })
  title?: string;

  @IsOptional()
  @IsObject({ message: vmsg.object('小组件配置') })
  config?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean({ message: vmsg.boolean('启用状态') })
  enabled?: boolean;

  @IsOptional()
  @IsInt({ message: vmsg.int('排序值') })
  @Min(0, { message: vmsg.min('排序值', 0) })
  sortOrder?: number;
}

export class UpdateHomeWidgetDto {
  @IsOptional()
  @IsIn(HOME_WIDGET_TYPES, {
    message: vmsg.oneOf('小组件类型', HOME_WIDGET_TYPES),
  })
  type?: HomeWidgetType;

  @IsOptional()
  @IsString({ message: vmsg.text('小组件标题') })
  @MaxLength(80, { message: vmsg.maxLength('小组件标题', 80) })
  title?: string;

  @IsOptional()
  @IsObject({ message: vmsg.object('小组件配置') })
  config?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean({ message: vmsg.boolean('启用状态') })
  enabled?: boolean;

  @IsOptional()
  @IsInt({ message: vmsg.int('排序值') })
  @Min(0, { message: vmsg.min('排序值', 0) })
  sortOrder?: number;
}
