import { getWidgetDefinition } from '@workspace/widgets';
import type { LayoutItem } from '@workspace/contracts';
import type { WidgetInstanceDto } from '@/lib/types';

export const BREAKPOINTS = ['lg', 'md', 'sm', 'xs'] as const;
export type Breakpoint = (typeof BREAKPOINTS)[number];
const COLUMNS: Record<Breakpoint, number> = { lg: 12, md: 10, sm: 6, xs: 4 };
export const RGL_BREAKPOINTS = { lg: 1200, md: 996, sm: 768, xs: 480 };
export const RGL_COLS = { lg: 12, md: 10, sm: 6, xs: 4 };

/** 将服务端布局补全到四个断点，并为新增或缺失的组件自动安排位置。 */
export function normalizeLayouts(
  source: Record<string, LayoutItem[]> | undefined,
  widgets: WidgetInstanceDto[],
): Record<Breakpoint, LayoutItem[]> {
  const widgetTypes = new Map(widgets.map((widget) => [widget.id, widget.type]));
  const result = {} as Record<Breakpoint, LayoutItem[]>;
  for (const breakpoint of BREAKPOINTS) {
    const cols = COLUMNS[breakpoint];
    const seen = new Set<string>();
    const items: LayoutItem[] = [];
    for (const raw of source?.[breakpoint] ?? []) {
      const type = widgetTypes.get(raw.i);
      if (!type || seen.has(raw.i)) continue;
      seen.add(raw.i);
      const definition = getWidgetDefinition(type);
      const minW = definition?.minSize.w ?? 1;
      const minH = definition?.minSize.h ?? 1;
      const w = Math.min(cols, Math.max(minW, Number(raw.w) || definition?.defaultSize.w || 3));
      const h = Math.max(minH, Number(raw.h) || definition?.defaultSize.h || 2);
      const x = Math.max(0, Math.min(Number(raw.x) || 0, cols - w));
      const y = Math.max(0, Number(raw.y) || 0);
      items.push({ i: raw.i, x, y, w, h, minW, minH });
    }
    let x = 0;
    let y = items.reduce((bottom, item) => Math.max(bottom, item.y + item.h), 0);
    let rowHeight = 0;
    for (const widget of widgets) {
      if (seen.has(widget.id)) continue;
      const definition = getWidgetDefinition(widget.type);
      const minW = definition?.minSize.w ?? 1;
      const minH = definition?.minSize.h ?? 1;
      const w = Math.min(cols, Math.max(minW, definition?.defaultSize.w ?? 3));
      const h = Math.max(minH, definition?.defaultSize.h ?? 2);
      if (x + w > cols) {
        x = 0;
        y += rowHeight;
        rowHeight = 0;
      }
      items.push({ i: widget.id, x, y, w, h, minW, minH });
      x += w;
      rowHeight = Math.max(rowHeight, h);
    }
    result[breakpoint] = items;
  }
  return result;
}
