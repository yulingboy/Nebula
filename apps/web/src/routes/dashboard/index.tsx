import { useState } from 'react';
import {
  Anchor,
  Badge,
  Button,
  Group,
  Modal,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Textarea,
  ThemeIcon,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import {
  IconAppWindow,
  IconArrowUpRight,
  IconClipboardList,
  IconLayoutDashboard,
  IconPlus,
  IconStarFilled,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import {
  EmptyState,
  ErrorState,
  InlineStats,
  LoadingState,
  PageContainer,
  PageHeader,
  ScrollRegion,
  SectionTitle,
} from '@/components/ui';
import { useCan, useMe } from '@/hooks/use-me';
import { api, getErrorMessage } from '@/lib/api-client';
import { formatRelative, initials, safeExternalUrl } from '@/lib/format';
import type { AppItem, BoardDetail, BoardItem, DashboardResponse, Paginated } from '@/lib/types';

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 6) return '夜深了';
  if (hour < 12) return '早上好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

const statLabels: Record<string, string> = {
  apps: '应用',
  boards: '看板',
  users: '用户',
  groups: '群组',
  activeSessions: '活跃会话',
};

export function DashboardPage() {
  const me = useMe();
  const can = useCan();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);

  const dashboardQuery = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get<DashboardResponse>('/dashboard'),
  });
  const boardsQuery = useQuery({
    queryKey: ['boards', { page: 1, pageSize: 6 }],
    queryFn: () => api.get<Paginated<BoardItem>>('/boards', { page: 1, pageSize: 6 }),
    enabled: can('board:list'),
  });
  const appsQuery = useQuery({
    queryKey: ['apps', { page: 1, pageSize: 6 }],
    queryFn: () => api.get<Paginated<AppItem>>('/apps', { page: 1, pageSize: 6 }),
    enabled: can('app:list'),
  });

  const createBoard = useMutation({
    mutationFn: (values: { name: string; description?: string; visibility: string }) =>
      api.post<BoardDetail>('/boards', values),
    onSuccess: async (board) => {
      await queryClient.invalidateQueries({ queryKey: ['boards'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setCreateOpen(false);
      notifications.show({
        title: '看板已创建',
        message: '现在可以添加组件并拖拽布局',
        color: 'green',
      });
      await navigate(`/boards/${board.id}`);
    },
    onError: (error) =>
      notifications.show({ title: '创建失败', message: getErrorMessage(error), color: 'red' }),
  });
  const form = useForm({
    initialValues: { name: '', description: '', visibility: 'PRIVATE' },
    validate: { name: (value) => (value.trim().length >= 1 ? null : '请输入看板名称') },
  });

  if (dashboardQuery.isPending) {
    return (
      <PageContainer size="wide">
        <LoadingState label="正在加载工作空间概览…" />
      </PageContainer>
    );
  }
  if (dashboardQuery.isError) {
    return (
      <PageContainer size="wide">
        <PageHeader title="仪表盘" />
        <ErrorState error={dashboardQuery.error} onRetry={() => void dashboardQuery.refetch()} />
      </PageContainer>
    );
  }

  const stats = dashboardQuery.data.stats;
  const statItems = Object.entries(stats)
    .filter(([, value]) => value !== null)
    .map(([key, value]) => ({ label: statLabels[key] ?? key, value }));
  const boards = boardsQuery.data?.items ?? [];
  const apps = appsQuery.data?.items ?? [];

  return (
    <PageContainer size="wide">
      <PageHeader
        title={`${greeting()}，${me.user.name}`}
        description="这是当前工作空间的概览。只展示你有权访问的应用、看板与系统信息。"
        actions={
          can('board:create') ? (
            <Button leftSection={<IconPlus size={16} />} onClick={() => setCreateOpen(true)}>
              新建看板
            </Button>
          ) : undefined
        }
      />

      {statItems.length > 0 ? <InlineStats items={statItems} /> : null}

      <SimpleGrid
        cols={{ base: 1, lg: 2 }}
        spacing="lg"
        mt="xl"
        verticalSpacing="xl"
        className="shrink-0"
      >
        <section>
          <SectionTitle
            title="看板"
            extra={
              <Link to="/dashboard" className="text-sm text-[var(--mantine-color-dimmed)]">
                共 {stats.boards ?? 0} 个
              </Link>
            }
          />
          {boardsQuery.isError ? (
            <ErrorState error={boardsQuery.error} onRetry={() => void boardsQuery.refetch()} />
          ) : boards.length === 0 ? (
            <EmptyState
              icon={<IconLayoutDashboard size={22} />}
              title="还没有可访问的看板"
              description="创建第一个看板，把常用应用、时钟和说明放到一起。"
              action={
                can('board:create') ? (
                  <Button
                    size="xs"
                    leftSection={<IconPlus size={14} />}
                    onClick={() => setCreateOpen(true)}
                  >
                    新建看板
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {boards.map((board) => (
                <Link key={board.id} to={`/boards/${board.id}`}>
                  <Paper
                    p="md"
                    className="h-full transition-colors hover:bg-[var(--mantine-color-default-hover)]"
                  >
                    <Group justify="space-between" mb={6} wrap="nowrap">
                      <Text fw={600} truncate>
                        {board.name}
                      </Text>
                      <Badge
                        size="xs"
                        variant={board.visibility === 'PUBLIC' ? 'light' : 'default'}
                      >
                        {board.visibility === 'PUBLIC' ? '公开' : '私有'}
                      </Badge>
                    </Group>
                    <Text size="xs" c="dimmed" lineClamp={2} mih={34}>
                      {board.description || '暂无描述'}
                    </Text>
                    <Text size="xs" c="dimmed" mt="sm">
                      {board.widgetCount} 个组件 · {formatRelative(board.updatedAt)}
                    </Text>
                  </Paper>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section>
          <SectionTitle
            title="快捷入口"
            extra={
              can('app:list') ? (
                <Link to="/apps" className="text-sm text-[var(--mantine-color-dimmed)]">
                  管理应用
                </Link>
              ) : null
            }
          />
          {appsQuery.isError ? (
            <ErrorState error={appsQuery.error} onRetry={() => void appsQuery.refetch()} />
          ) : apps.length === 0 ? (
            <EmptyState
              icon={<IconAppWindow size={22} />}
              title="还没有可访问的应用"
              description="添加应用入口后，可以在这里快速打开。"
              action={
                can('app:create') ? (
                  <Link to="/apps">
                    <Button size="xs" variant="light" leftSection={<IconPlus size={14} />}>
                      添加应用
                    </Button>
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {[...apps]
                .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite))
                .map((app) => {
                  const href = safeExternalUrl(app.url);
                  return (
                    <Paper key={app.id} p="md">
                      <Group wrap="nowrap" align="flex-start">
                        <ThemeIcon variant="light" color="brand" size={38} radius="md">
                          <span className="text-sm font-semibold">{initials(app.name)}</span>
                        </ThemeIcon>
                        <div className="min-w-0 flex-1">
                          <Group gap={6} wrap="nowrap">
                            <Text fw={600} size="sm" truncate>
                              {app.name}
                            </Text>
                            {app.isFavorite ? (
                              <IconStarFilled size={13} color="var(--mantine-color-yellow-6)" />
                            ) : null}
                          </Group>
                          <Text size="xs" c="dimmed" lineClamp={1}>
                            {app.description || new URL(app.url).hostname}
                          </Text>
                        </div>
                        {href ? (
                          <Anchor
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`打开 ${app.name}`}
                          >
                            <IconArrowUpRight size={17} />
                          </Anchor>
                        ) : null}
                      </Group>
                    </Paper>
                  );
                })}
            </div>
          )}
        </section>
      </SimpleGrid>

      {can('audit:read') ? (
        <section className="flex min-h-0 flex-1 flex-col">
          <SectionTitle
            title="最近动态"
            extra={
              <Link to="/audit-logs" className="text-sm text-[var(--mantine-color-dimmed)]">
                查看全部
              </Link>
            }
          />
          {dashboardQuery.data.recentAudit.length === 0 ? (
            <EmptyState icon={<IconClipboardList size={22} />} title="还没有审计记录" />
          ) : (
            <ScrollRegion className="pr-1">
              <Paper>
                <Stack gap={0}>
                  {dashboardQuery.data.recentAudit.map((item, index) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 px-4 py-3"
                      style={{
                        borderTop: index === 0 ? undefined : '1px solid var(--ws-border)',
                      }}
                    >
                      <ThemeIcon
                        size={28}
                        variant="light"
                        color={item.status === 'SUCCESS' ? 'gray' : 'red'}
                        radius="xl"
                      >
                        <IconClipboardList size={14} />
                      </ThemeIcon>
                      <div className="min-w-0 flex-1">
                        <Text size="sm" fw={500} truncate>
                          {item.action}
                          <Text span c="dimmed" fw={400}>
                            {' '}
                            · {item.resourceName ?? '—'}
                          </Text>
                        </Text>
                        <Text size="xs" c="dimmed">
                          {item.actorName ?? '系统'} · {formatRelative(item.createdAt)}
                        </Text>
                      </div>
                      <Badge
                        size="xs"
                        color={item.status === 'SUCCESS' ? 'green' : 'red'}
                        variant="light"
                      >
                        {item.status}
                      </Badge>
                    </div>
                  ))}
                </Stack>
              </Paper>
            </ScrollRegion>
          )}
        </section>
      ) : null}

      <Modal opened={createOpen} onClose={() => setCreateOpen(false)} title="新建看板" centered>
        <form onSubmit={form.onSubmit((values) => createBoard.mutate(values))}>
          <Stack>
            <TextInput
              label="名称"
              placeholder="例如：运维总览"
              required
              {...form.getInputProps('name')}
            />
            <Textarea
              label="描述"
              placeholder="这个看板用于什么？"
              minRows={2}
              {...form.getInputProps('description')}
            />
            <Select
              label="可见范围"
              description="私有看板只对所有者与获授权群组可见；公开看板对登录用户可读。"
              data={[
                { value: 'PRIVATE', label: '私有（推荐）' },
                { value: 'PUBLIC', label: '公开（登录用户只读）' },
              ]}
              {...form.getInputProps('visibility')}
            />
            <Group justify="flex-end" mt="sm">
              <Button variant="subtle" color="gray" onClick={() => setCreateOpen(false)}>
                取消
              </Button>
              <Button type="submit" loading={createBoard.isPending}>
                创建看板
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </PageContainer>
  );
}
