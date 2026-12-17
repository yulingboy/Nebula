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
  @IsIn(HOME_WIDGET_TYPES)
  type!: HomeWidgetType;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  title?: string;

  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class UpdateHomeWidgetDto {
  @IsOptional()
  @IsIn(HOME_WIDGET_TYPES)
  type?: HomeWidgetType;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  title?: string;

  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
