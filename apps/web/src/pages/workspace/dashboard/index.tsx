import { useState } from 'react';
import { Anchor, Badge, Button, Group, Paper, SimpleGrid, Text, ThemeIcon } from '@mantine/core';
import {
  IconAppWindow,
  IconArrowUpRight,
  IconLayoutDashboard,
  IconPlus,
  IconStarFilled,
} from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import {
  EmptyState,
  ErrorState,
  InlineStats,
  LoadingState,
  PageContainer,
  PageHeader,
  SectionTitle,
} from '@/components/common/ui';
import { CreateBoardModal } from './CreateBoardModal';
import { RecentActivitySection } from './RecentActivitySection';
import { useCan, useMe } from '@/hooks/use-me';
import { api } from '@/lib/api-client';
import { formatRelative, initials, safeExternalUrl } from '@/lib/format';
import type { AppItem, BoardItem, DashboardResponse, Paginated } from '@/lib/types';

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

      {can('audit:read') ? <RecentActivitySection items={dashboardQuery.data.recentAudit} /> : null}

      {createOpen ? <CreateBoardModal onClose={() => setCreateOpen(false)} /> : null}
    </PageContainer>
  );
}
