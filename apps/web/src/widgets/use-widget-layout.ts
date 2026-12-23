import { useEffect, useState } from 'react';
import { useMe } from '@/hooks/use-me';
import type { HomeWidgetItem } from '@/types';
import { orderWidgets, reorder } from './widget-order';
export function useWidgetLayout(items: HomeWidgetItem[]) {
  const me = useMe();
  const layoutStorageKey = `workspace-home-widget-layout:${me.user.id}`;
  const [editing, setEditing] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [layout, setLayout] = useState<{ order: string[]; wide: string[] }>(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(layoutStorageKey) ?? '{}') as {
        order?: unknown;
        wide?: unknown;
      };
      return {
        order: Array.isArray(saved.order)
          ? saved.order.filter((item): item is string => typeof item === 'string')
          : [],
        wide: Array.isArray(saved.wide)
          ? saved.wide.filter((item): item is string => typeof item === 'string')
          : [],
      };
    } catch {
      return { order: [], wide: [] };
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(layoutStorageKey, JSON.stringify(layout));
    } catch {
      // 存储不可用时仅保留当前会话的布局。
    }
  }, [layout, layoutStorageKey]);
  const widgets = orderWidgets(
    items.filter((item) => item.enabled),
    layout.order,
  );
  const moveWidget = (index: number, delta: number) => {
    const order = reorder(
      widgets.map((w) => w.id),
      index,
      index + delta,
    );
    setLayout((current) => ({ ...current, order }));
  };
  function dropOn(dragged: string, target: string) {
    const ids = widgets.map((w) => w.id);
    const order = reorder(ids, ids.indexOf(dragged), ids.indexOf(target));
    setLayout((current) => ({ ...current, order }));
    setDraggingId(null);
  }
  function resetLayout() {
    setLayout({ order: [], wide: [] });
    setDraggingId(null);
  }
  const toggleWide = (id: string) => {
    setLayout((current) => ({
      ...current,
      wide: current.wide.includes(id)
        ? current.wide.filter((item) => item !== id)
        : [...current.wide, id],
    }));
  };
  return {
    widgets,
    layout,
    editing,
    setEditing,
    draggingId,
    setDraggingId,
    dropOn,
    resetLayout,
    moveWidget,
    toggleWide,
  };
}
