import { useEffect, useState } from 'react';
import { Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import { IconArrowLeft } from '@tabler/icons-react';
import { WidgetConfigModal } from '@/components/widgets/WidgetConfigModal';
import { ErrorState, LoadingState, PageContainer } from '@/components/common/ui';
import { useCan } from '@/hooks/use-me';
import { api, getErrorMessage } from '@/lib/api-client';
import type { AppItem, BoardDetail, Paginated, WidgetInstanceDto } from '@/lib/types';
import type { LayoutItem } from '@workspace/contracts';
import { normalizeLayouts, type Breakpoint } from './boardLayout';
import { BoardCanvas } from './BoardCanvas';
import { AddWidgetModal } from './AddWidgetModal';
import { BoardInfoModal } from './BoardInfoModal';
import { BoardHeader } from './BoardHeader';
import { BoardAccessModal } from './BoardAccessModal';

export function BoardEditorPage() {
  const { boardId = '' } = useParams<{ boardId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const can = useCan();
  const [board, setBoard] = useState<BoardDetail | null>(null);
  const [layouts, setLayouts] = useState<Record<Breakpoint, LayoutItem[]>>(() =>
    normalizeLayouts(undefined, []),
  );
  const [dirty, setDirty] = useState(false);
  const [breakpoint, setBreakpoint] = useState<Breakpoint>('lg');
  const [addOpen, setAddOpen] = useState(false);
  const [editingWidget, setEditingWidget] = useState<WidgetInstanceDto | null>(null);
  const [accessOpen, setAccessOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  const boardQuery = useQuery({
    queryKey: ['board', boardId],
    queryFn: () => api.get<BoardDetail>(`/boards/${boardId}`),
    enabled: Boolean(boardId),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
  const appsQuery = useQuery({
    queryKey: ['apps', 'for-board', 1],
    queryFn: () => api.get<Paginated<AppItem>>('/apps', { page: 1, pageSize: 100 }),
    enabled: can('app:list'),
    staleTime: 60_000,
  });

  useEffect(() => {
    setBoard(null);
    setLayouts(normalizeLayouts(undefined, []));
    setDirty(false);
    setEditingWidget(null);
    setInfoOpen(false);
    setAccessOpen(false);
    setAddOpen(false);
  }, [boardId]);

  useEffect(() => {
    if (!boardQuery.data) return;
    setBoard(boardQuery.data);
    setLayouts(normalizeLayouts(boardQuery.data.layouts, boardQuery.data.widgets));
    setDirty(false);
  }, [boardQuery.data]);

  const saveLayoutMutation = useMutation({
    mutationFn: (variables: { revision: number; breakpoints: Record<Breakpoint, LayoutItem[]> }) =>
      api.put<{ revision: number }>(`/boards/${boardId}/layout`, {
        revision: variables.revision,
        breakpoints: variables.breakpoints,
      }),
    onSuccess: async (result) => {
      setBoard((current) => (current ? { ...current, revision: result.revision } : current));
      setDirty(false);
      await queryClient.invalidateQueries({ queryKey: ['boards'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      notifications.show({
        title: '布局已保存',
        message: '刷新页面后可以恢复当前布局',
        color: 'green',
      });
    },
    onError: (error) =>
      notifications.show({ title: '保存布局失败', message: getErrorMessage(error), color: 'red' }),
  });

  const addWidgetMutation = useMutation({
    mutationFn: (type: string) =>
      api.post<{ widget: WidgetInstanceDto; revision: number }>(`/boards/${boardId}/widgets`, {
        type,
      }),
    onSuccess: (result) => {
      if (!board) return;
      const widgets = [...board.widgets, result.widget];
      setBoard({
        ...board,
        widgets,
        widgetCount: widgets.length,
        revision: result.revision,
        updatedAt: new Date().toISOString(),
      });
      setLayouts(normalizeLayouts(layouts, widgets));
      setDirty(true);
      setAddOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['boards'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      notifications.show({
        title: '组件已添加',
        message: '拖动标题栏调整位置，拖动右下角调整尺寸，完成后请保存布局',
        color: 'green',
      });
    },
    onError: (error) =>
      notifications.show({ title: '添加组件失败', message: getErrorMessage(error), color: 'red' }),
  });

  const deleteWidget = (widget: WidgetInstanceDto) => {
    modals.openConfirmModal({
      title: '移除组件',
      centered: true,
      children: <Text size="sm">确定从看板中移除这个组件吗？它的配置会一并删除。</Text>,
      labels: { confirm: '移除', cancel: '取消' },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          const result = await api.delete<{ revision: number }>(`/widgets/${widget.id}`);
          const current = board;
          if (!current) return;
          const widgets = current.widgets.filter((item) => item.id !== widget.id);
          setBoard({
            ...current,
            widgets,
            widgetCount: widgets.length,
            revision: result.revision,
            updatedAt: new Date().toISOString(),
          });
          setLayouts(normalizeLayouts(layouts, widgets));
          void queryClient.invalidateQueries({ queryKey: ['boards'] });
          void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
          notifications.show({ title: '组件已移除', message: '操作已完成', color: 'green' });
        } catch (error) {
          notifications.show({ title: '移除失败', message: getErrorMessage(error), color: 'red' });
        }
      },
    });
  };

  const deleteBoard = () => {
    if (!board) return;
    modals.openConfirmModal({
      title: '删除看板',
      centered: true,
      children: (
        <Text size="sm">
          确定删除看板「{board.name}」吗？布局、组件实例和群组授权将一并删除，此操作不可撤销。
        </Text>
      ),
      labels: { confirm: '删除看板', cancel: '取消' },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await api.delete(`/boards/${boardId}`);
          await queryClient.invalidateQueries({ queryKey: ['boards'] });
          await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
          notifications.show({ title: '看板已删除', message: '操作已完成', color: 'green' });
          await navigate('/dashboard');
        } catch (error) {
          notifications.show({ title: '删除失败', message: getErrorMessage(error), color: 'red' });
        }
      },
    });
  };

  const apps = appsQuery.data?.items ?? [];
  const editable = Boolean(board?.canEdit);
  if (!board) {
    if (boardQuery.isPending)
      return (
        <PageContainer size="fluid">
          <LoadingState label="正在加载看板…" />
        </PageContainer>
      );
    if (boardQuery.isError)
      return (
        <PageContainer size="fluid">
          <Link
            to="/dashboard"
            className="mb-4 inline-flex items-center gap-1 text-sm text-[var(--mantine-color-dimmed)]"
          >
            <IconArrowLeft size={15} /> 返回仪表盘
          </Link>
          <ErrorState
            error={boardQuery.error}
            onRetry={() => void boardQuery.refetch()}
            title="无法打开这个看板"
          />
        </PageContainer>
      );
    return null;
  }

  return (
    <PageContainer size="fluid">
      <BoardHeader
        board={board}
        editable={editable}
        dirty={dirty}
        saving={saveLayoutMutation.isPending}
        canUseWidgets={can('widget:use')}
        breakpoint={breakpoint}
        onShare={() => setAccessOpen(true)}
        onEdit={() => setInfoOpen(true)}
        onAdd={() => setAddOpen(true)}
        onSave={() => saveLayoutMutation.mutate({ revision: board.revision, breakpoints: layouts })}
        onDelete={deleteBoard}
      />

      <BoardCanvas
        widgets={board.widgets}
        apps={apps}
        editable={editable}
        layouts={layouts}
        onLayoutsChange={setLayouts}
        onBreakpointChange={setBreakpoint}
        onDirty={() => setDirty(true)}
        onEditWidget={setEditingWidget}
        onDeleteWidget={deleteWidget}
        onAddFirst={() => setAddOpen(true)}
      />

      <AddWidgetModal
        opened={addOpen}
        onClose={() => setAddOpen(false)}
        pendingType={addWidgetMutation.isPending ? (addWidgetMutation.variables ?? null) : null}
        onAdd={(type) => addWidgetMutation.mutate(type)}
      />

      {infoOpen ? (
        <BoardInfoModal
          board={board}
          onClose={() => setInfoOpen(false)}
          onSaved={(updated) => {
            setBoard((current) =>
              current
                ? {
                    ...current,
                    name: updated.name,
                    description: updated.description,
                    slug: updated.slug,
                    visibility: updated.visibility,
                    updatedAt: updated.updatedAt,
                    canEdit: updated.canEdit,
                    canManage: updated.canManage,
                  }
                : current,
            );
            setInfoOpen(false);
          }}
        />
      ) : null}

      {editingWidget ? (
        <WidgetConfigModal
          widget={editingWidget}
          apps={apps}
          onClose={() => setEditingWidget(null)}
          onSaved={(updated) => {
            setBoard((current) =>
              current
                ? {
                    ...current,
                    widgets: current.widgets.map((item) =>
                      item.id === updated.id ? updated : item,
                    ),
                  }
                : current,
            );
            setEditingWidget(null);
          }}
        />
      ) : null}

      {accessOpen ? (
        <BoardAccessModal
          board={board}
          onClose={() => setAccessOpen(false)}
          onSaved={(access) => setBoard((current) => (current ? { ...current, access } : current))}
        />
      ) : null}

      <div className="mt-3 shrink-0 text-xs text-[var(--mantine-color-dimmed)]">
        看板由 {board.ownerName} 创建；当前编辑版本 r{board.revision}
        。并发保存会返回冲突，不会静默覆盖他人修改。
      </div>
    </PageContainer>
  );
}
