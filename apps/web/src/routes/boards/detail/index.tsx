import { useEffect, useMemo, useState, type ComponentType } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Menu,
  Modal,
  Paper,
  Select,
  Stack,
  Text,
  TextInput,
  Textarea,
  ThemeIcon,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import {
  IconApps,
  IconArrowLeft,
  IconCalendar,
  IconClock,
  IconDots,
  IconMarkdown,
  IconPencil,
  IconPlus,
  IconShare,
  IconTrash,
  IconTypography,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import { Responsive, useContainerWidth, verticalCompactor, type Layout } from 'react-grid-layout';
import { getWidgetDefinition, WIDGET_DEFINITIONS } from '@workspace/widgets';
import type { LayoutItem } from '@workspace/contracts';
import { AccessEditorModal } from '@/components/common/AccessEditorModal';
import { WidgetConfigModal } from '@/components/widgets/WidgetConfigModal';
import { WidgetRenderer } from '@/components/widgets/WidgetRenderer';
import { EmptyState, ErrorState, LoadingState, PageContainer } from '@/components/ui';
import { useCan } from '@/hooks/use-me';
import { api, getErrorMessage } from '@/lib/api-client';
import { formatRelative } from '@/lib/format';
import type { AppItem, BoardDetail, Paginated, WidgetInstanceDto } from '@/lib/types';

const BREAKPOINTS = ['lg', 'md', 'sm', 'xs'] as const;
type Breakpoint = (typeof BREAKPOINTS)[number];
const COLUMNS: Record<Breakpoint, number> = { lg: 12, md: 10, sm: 6, xs: 4 };
const RGL_BREAKPOINTS = { lg: 1200, md: 996, sm: 768, xs: 480 };
const RGL_COLS = { lg: 12, md: 10, sm: 6, xs: 4 };

const widgetIcons: Record<string, ComponentType<{ size?: number }>> = {
  'app-link': IconApps,
  clock: IconClock,
  date: IconCalendar,
  text: IconTypography,
  markdown: IconMarkdown,
};

/** 将服务端布局补全到四个断点，并为新增或缺失的组件自动安排位置。 */
function normalizeLayouts(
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

function WidgetCard({
  widget,
  apps,
  editable,
  onEdit,
  onDelete,
}: {
  widget: WidgetInstanceDto;
  apps: AppItem[];
  editable: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const definition = getWidgetDefinition(widget.type);
  const Icon = widgetIcons[widget.type] ?? IconApps;
  return (
    <Paper className="ws-widget-card flex h-full flex-col" p={0}>
      <div
        className={`widget-drag-handle flex items-center justify-between gap-2 px-3 py-2 ${
          editable ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
        style={{ borderBottom: '1px solid var(--ws-border)' }}
      >
        <Group gap={7} wrap="nowrap" className="min-w-0">
          <ThemeIcon size={22} radius="sm" variant="light" color="gray">
            <Icon size={14} />
          </ThemeIcon>
          <Text size="xs" fw={600} c="dimmed" truncate>
            {definition?.name ?? widget.type}
          </Text>
        </Group>
        {editable ? (
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <ActionIcon variant="subtle" color="gray" size="sm" aria-label="组件操作">
                <IconDots size={15} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item leftSection={<IconPencil size={14} />} onClick={onEdit}>
                编辑配置
              </Menu.Item>
              <Menu.Item color="red" leftSection={<IconTrash size={14} />} onClick={onDelete}>
                移除组件
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        ) : null}
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        <WidgetRenderer widget={widget} apps={apps} />
      </div>
    </Paper>
  );
}

export function BoardEditorPage() {
  const { boardId = '' } = useParams<{ boardId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const can = useCan();
  const { width, containerRef, mounted } = useContainerWidth();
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

  const infoForm = useForm({
    initialValues: { name: '', description: '', visibility: 'PRIVATE' },
    validate: { name: (value) => (value.trim() ? null : '请输入看板名称') },
  });
  const infoMutation = useMutation({
    mutationFn: (values: { name: string; description: string; visibility: string }) =>
      api.patch<BoardDetail>(`/boards/${boardId}`, {
        name: values.name.trim(),
        description: values.description.trim(),
        visibility: values.visibility,
      }),
    onSuccess: async (updated) => {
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
      await queryClient.invalidateQueries({ queryKey: ['boards'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      notifications.show({ title: '看板信息已更新', message: '操作已完成', color: 'green' });
    },
    onError: (error) =>
      notifications.show({ title: '保存失败', message: getErrorMessage(error), color: 'red' }),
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
  const definitions = useMemo(
    () =>
      WIDGET_DEFINITIONS.map((definition) => ({
        type: definition.type,
        name: definition.name,
        description: definition.description,
        category: definition.category,
        defaultSize: definition.defaultSize,
        minSize: definition.minSize,
        requiresIntegration: definition.requiresIntegration,
      })),
    [],
  );

  if (boardQuery.isPending && !board) {
    return (
      <PageContainer size="fluid">
        <LoadingState label="正在加载看板…" />
      </PageContainer>
    );
  }
  if (boardQuery.isError && !board) {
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
  }
  if (!board) return null;

  const openInfo = () => {
    infoForm.setValues({
      name: board.name,
      description: board.description ?? '',
      visibility: board.visibility,
    });
    setInfoOpen(true);
  };

  return (
    <PageContainer size="fluid">
      <Link
        to="/dashboard"
        className="mb-4 inline-flex shrink-0 items-center gap-1 text-sm text-[var(--mantine-color-dimmed)] hover:underline"
      >
        <IconArrowLeft size={15} /> 返回仪表盘
      </Link>

      <div className="mb-5 flex shrink-0 flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Group gap="sm" wrap="wrap">
            <h1 className="m-0 text-[28px] font-semibold leading-tight">{board.name}</h1>
            <Badge variant={board.visibility === 'PUBLIC' ? 'light' : 'default'} size="sm">
              {board.visibility === 'PUBLIC' ? '公开只读' : '私有'}
            </Badge>
            {!editable ? (
              <Badge variant="light" color="gray" size="sm">
                只读
              </Badge>
            ) : null}
          </Group>
          <Text size="sm" c="dimmed" mt={6}>
            {board.description || '暂无描述'} · {board.widgetCount} 个组件 · 更新于{' '}
            {formatRelative(board.updatedAt)}
          </Text>
        </div>
        <Group gap="xs" wrap="wrap">
          {board.canManage ? (
            <Button
              variant="default"
              leftSection={<IconShare size={15} />}
              onClick={() => setAccessOpen(true)}
            >
              共享
            </Button>
          ) : null}
          {editable ? (
            <Button variant="default" leftSection={<IconPencil size={15} />} onClick={openInfo}>
              编辑信息
            </Button>
          ) : null}
          {editable ? (
            <Button
              variant="default"
              leftSection={<IconPlus size={16} />}
              onClick={() => setAddOpen(true)}
              disabled={!can('widget:use')}
            >
              添加组件
            </Button>
          ) : null}
          {editable ? (
            <Button
              loading={saveLayoutMutation.isPending}
              disabled={!dirty}
              onClick={() =>
                saveLayoutMutation.mutate({ revision: board.revision, breakpoints: layouts })
              }
            >
              {dirty ? '保存布局' : '布局已保存'}
            </Button>
          ) : null}
          {board.canManage ? (
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon variant="default" size="lg" aria-label="看板更多操作">
                  <IconDots size={17} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item color="red" leftSection={<IconTrash size={15} />} onClick={deleteBoard}>
                  删除看板
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          ) : null}
        </Group>
      </div>

      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-2 text-xs text-[var(--mantine-color-dimmed)]">
        <Badge size="xs" variant="light" color="gray">
          断点 {breakpoint}
        </Badge>
        {editable ? (
          <span>拖动组件标题栏移动；拖动组件右下角调整尺寸。每个断点独立保存。</span>
        ) : (
          <span>你对此看板只有查看权限。</span>
        )}
        {dirty ? (
          <Text span size="xs" c="orange.6" fw={600}>
            有未保存的布局更改
          </Text>
        ) : null}
      </div>

      <div ref={containerRef} className="ws-grid-wrap min-h-0 w-full flex-1 overflow-auto pr-1">
        {board.widgets.length === 0 ? (
          <EmptyState
            title="这个看板还是空的"
            description="添加组件来展示常用应用、时钟、日期、文本或 Markdown。"
            action={
              editable ? (
                <Button leftSection={<IconPlus size={15} />} onClick={() => setAddOpen(true)}>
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
              if (BREAKPOINTS.includes(value as Breakpoint)) setBreakpoint(value as Breakpoint);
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
              setLayouts(next);
            }}
            onDragStop={() => setDirty(true)}
            onResizeStop={() => setDirty(true)}
          >
            {board.widgets.map((widget) => (
              <div key={widget.id}>
                <WidgetCard
                  widget={widget}
                  apps={apps}
                  editable={editable}
                  onEdit={() => setEditingWidget(widget)}
                  onDelete={() => deleteWidget(widget)}
                />
              </div>
            ))}
          </Responsive>
        ) : null}
      </div>

      <Modal opened={addOpen} onClose={() => setAddOpen(false)} title="添加组件" centered size="lg">
        <Text size="sm" c="dimmed" mb="md">
          组件定义由代码注册，首版不支持从外部安装任意 JavaScript。
        </Text>
        <div className="grid gap-3 sm:grid-cols-2">
          {definitions.map((definition) => (
            <Paper key={definition.type} p="md">
              <Text fw={600} size="sm">
                {definition.name}
              </Text>
              <Text size="xs" c="dimmed" mt={4} mb="sm">
                {definition.description}
              </Text>
              <Group justify="space-between">
                <Text size="xs" c="dimmed">
                  {definition.category} · {definition.defaultSize.w}×{definition.defaultSize.h}
                </Text>
                <Button
                  size="xs"
                  variant="light"
                  loading={
                    addWidgetMutation.isPending && addWidgetMutation.variables === definition.type
                  }
                  onClick={() => addWidgetMutation.mutate(definition.type)}
                >
                  添加
                </Button>
              </Group>
            </Paper>
          ))}
        </div>
      </Modal>

      <Modal opened={infoOpen} onClose={() => setInfoOpen(false)} title="看板信息" centered>
        <form onSubmit={infoForm.onSubmit((values) => infoMutation.mutate(values))}>
          <Stack>
            <TextInput label="名称" required {...infoForm.getInputProps('name')} />
            <Textarea label="描述" minRows={2} {...infoForm.getInputProps('description')} />
            <Select
              label="可见范围"
              description="公开看板对全部登录用户只读；私有看板仅所有者与获授权群组可见。"
              data={[
                { value: 'PRIVATE', label: '私有（推荐）' },
                { value: 'PUBLIC', label: '公开（登录用户只读）' },
              ]}
              disabled={!board.canManage}
              {...infoForm.getInputProps('visibility')}
            />
            <Text size="xs" c="dimmed">
              slug：{board.slug} · revision：{board.revision}
            </Text>
            <Group justify="flex-end" mt="sm">
              <Button variant="subtle" color="gray" onClick={() => setInfoOpen(false)}>
                取消
              </Button>
              <Button type="submit" loading={infoMutation.isPending}>
                保存信息
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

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

      {accessOpen && board ? (
        <AccessEditorModal
          opened={accessOpen}
          onClose={() => setAccessOpen(false)}
          title="看板群组授权"
          resourceName={board.name}
          grants={board.access}
          onSave={async (grants) => {
            await api.put(`/boards/${boardId}/access`, { grants });
            setBoard((current) => {
              if (!current) return current;
              const groupMap = new Map(current.access.map((grant) => [grant.groupId, grant.group]));
              return {
                ...current,
                access: grants.map((grant) => ({
                  ...grant,
                  group: groupMap.get(grant.groupId) ?? {
                    id: grant.groupId,
                    name: grant.groupId,
                    color: null,
                  },
                })),
              };
            });
          }}
        />
      ) : null}

      <div className="mt-3 shrink-0 text-xs text-[var(--mantine-color-dimmed)]">
        看板由 {board.ownerName} 创建；当前编辑版本 r{board.revision}
        。并发保存会返回冲突，不会静默覆盖他人修改。
      </div>
    </PageContainer>
  );
}
