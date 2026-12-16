import { BadRequestException } from '@nestjs/common';
import { getWidgetDefinition } from '@workspace/widgets';
import { z } from 'zod';
import type { SaveBoardLayoutDto } from './dto/boards.dto';

export const columnsByBreakpoint: Record<string, number> = { lg: 12, md: 10, sm: 6, xs: 4 };

export const layoutItemSchema = z.object({
  i: z.string().uuid(),
  x: z.number().int().min(0).max(100),
  y: z.number().int().min(0).max(100_000),
  w: z.number().int().min(1).max(50),
  h: z.number().int().min(1).max(50),
});

export type ParsedLayoutItem = z.infer<typeof layoutItemSchema>;

const saveLayoutSchema = z.object({
  revision: z.number().int().min(1),
  breakpoints: z
    .partialRecord(z.enum(['lg', 'md', 'sm', 'xs']), z.array(layoutItemSchema).max(200))
    .refine((value) => Object.keys(value).length > 0, '至少需要一个断点布局'),
});

export function parseLayoutInput(input: SaveBoardLayoutDto) {
  const parsed = saveLayoutSchema.safeParse({
    revision: input.revision,
    breakpoints: input.breakpoints,
  });
  if (!parsed.success) {
    throw new BadRequestException({
      statusCode: 400,
      code: 'INVALID_LAYOUT',
      message: parsed.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('；'),
    });
  }
  return parsed.data;
}

/** 校验布局项归属、重复项、组件最小尺寸与断点列边界，并规范化持久化结构。 */
export function normalizeLayoutBreakpoints(
  breakpoints: Record<string, ParsedLayoutItem[]>,
  widgets: Array<{ id: string; type: string }>,
): Record<string, Array<Record<string, string | number>>> {
  const widgetTypes = new Map(widgets.map((widget) => [widget.id, widget.type]));
  const normalized: Record<string, ParsedLayoutItem[]> = {};

  for (const [breakpoint, items] of Object.entries(breakpoints)) {
    const columns = columnsByBreakpoint[breakpoint] ?? 0;
    const seen = new Set<string>();
    normalized[breakpoint] = items.map((item) => {
      const type = widgetTypes.get(item.i);
      if (!type) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'WIDGET_NOT_ON_BOARD',
          message: `布局引用了不属于该看板的组件：${item.i}`,
        });
      }
      if (seen.has(item.i)) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'DUPLICATE_LAYOUT_ITEM',
          message: `布局包含重复的组件：${item.i}`,
        });
      }
      seen.add(item.i);
      const definition = getWidgetDefinition(type);
      if (definition && (item.w < definition.minSize.w || item.h < definition.minSize.h)) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'WIDGET_TOO_SMALL',
          message: `${definition.name} 最小尺寸为 ${definition.minSize.w}×${definition.minSize.h}`,
        });
      }
      if (item.x + item.w > columns) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'LAYOUT_OUT_OF_BOUNDS',
          message: `${breakpoint} 布局列数为 ${columns}，组件 ${item.i} 超出边界`,
        });
      }
      return {
        i: item.i,
        x: item.x,
        y: item.y,
        w: item.w,
        h: item.h,
        ...(definition ? { minW: definition.minSize.w, minH: definition.minSize.h } : {}),
      };
    });
  }
  return normalized;
}
