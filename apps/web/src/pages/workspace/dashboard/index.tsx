import { keys } from '@/app/query-keys';
import { AppIcon } from '@/components/common/AppIcon';
import { Anchor, Button, Group, Paper, Text, ThemeIcon } from '@mantine/core';
import { IconAppWindow, IconArrowUpRight, IconPlus, IconStarFilled } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import {
  EmptyState,
  ErrorState,
  InlineStats,
  LoadingState,
  PageContainer,
  PageHeader,
  ScrollRegion,
  SectionTitle,
} from '@/components/common/ui';
import { RecentActivitySection } from './RecentActivitySection';
import { useCan, useMe } from '@/hooks/use-me';
import { getDashboard, listApps } from '@/api';
import { greetingForHour, initials, safeExternalUrl } from '@/utils/format';

const statLabels: Record<string, string> = {
  apps: '应用',
  users: '用户',
  groups: '群组',
  activeSessions: '活跃会话',
};

export function DashboardPage() {
  const me = useMe();
  const can = useCan();

  const dashboardQuery = useQuery({
    queryKey: keys.dashboard,
    queryFn: getDashboard,
  });
  const appsQuery = useQuery({
    queryKey: [...keys.apps, { page: 1, pageSize: 6 }],
    queryFn: ({ signal }) => listApps({ page: 1, pageSize: 6 }, signal),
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
  const apps = appsQuery.data?.items ?? [];

  return (
    <PageContainer size="wide">
      <PageHeader
        title={`${greetingForHour()}，${me.user.name}`}
        description="这是当前工作空间的概览。只展示你有权访问的应用与系统信息。"
      />

      <ScrollRegion>
        {statItems.length > 0 ? <InlineStats items={statItems} /> : null}

        <section className="mt-xl shrink-0">
          <SectionTitle
            title="快捷入口"
            extra={
              can('app:list') ? (
                <Link to="/admin/apps" className="text-sm text-[var(--mantine-color-dimmed)]">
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
                  <Button
                    component={Link}
                    to="/admin/apps"
                    size="xs"
                    variant="light"
                    leftSection={<IconPlus size={14} />}
                  >
                    添加应用
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {[...apps]
                .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite))
                .map((app) => {
                  const href = safeExternalUrl(app.url);
                  return (
                    <Paper key={app.id} p="md">
                      <Group wrap="nowrap" align="flex-start">
                        <ThemeIcon radius="md" variant="light" color="brand" size={38}>
                          <AppIcon src={app.iconUrl ?? app.icon} size={24}>
                            <span className="text-sm font-semibold">{initials(app.name)}</span>
                          </AppIcon>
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

        {can('audit:read') ? (
          <RecentActivitySection items={dashboardQuery.data.recentAudit} />
        ) : null}
      </ScrollRegion>
    </PageContainer>
  );
}
