import { Button } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { Responsive, useContainerWidth, verticalCompactor, type Layout } from 'react-grid-layout';
import type { LayoutItem } from '@workspace/contracts';
import { EmptyState } from '@/components/common/ui';
import type { AppItem, WidgetInstanceDto } from '@/lib/types';
import { BREAKPOINTS, RGL_BREAKPOINTS, RGL_COLS, type Breakpoint } from './boardLayout';
import { WidgetCard } from './WidgetCard';

export function BoardCanvas({
  widgets,
  apps,
  editable,
  layouts,
  onLayoutsChange,
  onBreakpointChange,
  onDirty,
  onEditWidget,
  onDeleteWidget,
  onAddFirst,
}: {
  widgets: WidgetInstanceDto[];
  apps: AppItem[];
  editable: boolean;
  layouts: Record<Breakpoint, LayoutItem[]>;
  onLayoutsChange: (layouts: Record<Breakpoint, LayoutItem[]>) => void;
  onBreakpointChange: (breakpoint: Breakpoint) => void;
  onDirty: () => void;
  onEditWidget: (widget: WidgetInstanceDto) => void;
  onDeleteWidget: (widget: WidgetInstanceDto) => void;
  onAddFirst: () => void;
}) {
  const { width, containerRef, mounted } = useContainerWidth();

  return (
    <div ref={containerRef} className="ws-grid-wrap min-h-0 w-full flex-1 overflow-auto pr-1">
      {widgets.length === 0 ? (
        <EmptyState
          title="这个看板还是空的"
          description="添加组件来展示常用应用、时钟、日期、文本或 Markdown。"
          action={
            editable ? (
              <Button leftSection={<IconPlus size={15} />} onClick={onAddFirst}>
                添加第一个组件
              </Button>
            ) : undefined
          }
        />
      ) : mounted ? (
        <Responsive
          width={width}
          layouts={layouts}
          breakpoints={RGL_BREAKPOINTS}
          cols={RGL_COLS}
          rowHeight={58}
          margin={[12, 12]}
          containerPadding={[0, 0]}
          compactor={verticalCompactor}
          dragConfig={{
            enabled: editable,
            handle: '.widget-drag-handle',
            cancel: 'button,a,input,textarea,select,[data-no-drag]',
            threshold: 3,
            allowMobileScroll: true,
          }}
          resizeConfig={{ enabled: editable }}
          onBreakpointChange={(value) => {
            if (BREAKPOINTS.includes(value as Breakpoint)) {
              onBreakpointChange(value as Breakpoint);
            }
          }}
          onLayoutChange={(_layout: Layout, allLayouts) => {
            const next = {} as Record<Breakpoint, LayoutItem[]>;
            for (const bp of BREAKPOINTS) {
              next[bp] = (allLayouts[bp] ?? []).map((item) => ({
                i: item.i,
                x: item.x,
                y: item.y,
                w: item.w,
                h: item.h,
                ...(typeof item.minW === 'number' ? { minW: item.minW } : {}),
                ...(typeof item.minH === 'number' ? { minH: item.minH } : {}),
              }));
            }
            onLayoutsChange(next);
          }}
          onDragStop={onDirty}
          onResizeStop={onDirty}
        >
          {widgets.map((widget) => (
            <div key={widget.id}>
              <WidgetCard
                widget={widget}
                apps={apps}
                editable={editable}
                onEdit={() => onEditWidget(widget)}
                onDelete={() => onDeleteWidget(widget)}
              />
            </div>
          ))}
        </Responsive>
      ) : null}
    </div>
  );
}
