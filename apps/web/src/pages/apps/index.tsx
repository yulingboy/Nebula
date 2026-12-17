import { useMemo, useState } from 'react';
import { Badge, Group, Paper, Text, TextInput, ThemeIcon, Title } from '@mantine/core';
import { IconAppWindow, IconSearch, IconStarFilled } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { listApps } from '@/api';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/ui';
import { AppHeader } from '@/layouts/AppHeader';
import type { AppItem } from '@/types';

function PageAppCard({ app }: { app: AppItem }) {
  let host = app.url;
  try {
    host = new URL(app.url).host;
  } catch {
    // 无法解析时保留原始 URL 文本。
  }
  return (
    <Link
      to={`/?open=${encodeURIComponent(app.id)}`}
      className="group block h-full text-[var(--mantine-color-text)] no-underline focus-visible:outline-none"
      aria-label={`打开 ${app.name}`}
    >
      <Paper
        p="lg"
        radius="lg"
        withBorder
        shadow="xs"
        className="h-full transition-colors group-hover:border-[var(--mantine-primary-color-filled)]"
      >
        <Group wrap="nowrap" align="flex-start" gap="md">
          <ThemeIcon size={46} variant="default" color={app.category?.color ?? 'brand'}>
            {app.icon ? (
              <img src={app.icon} alt="" className="h-7 w-7 object-contain" />
            ) : (
              <IconAppWindow size={20} />
            )}
          </ThemeIcon>
          <div className="min-w-0 flex-1">
            <Group gap={6} wrap="nowrap">
              <Text fw={600} lineClamp={1}>
                {app.name}
              </Text>
              {app.isFavorite ? (
                <IconStarFilled size={13} color="var(--mantine-color-yellow-6)" aria-hidden />
              ) : null}
            </Group>
            <Text size="xs" mt={4} lineClamp={2}>
              {app.description || host}
            </Text>
          </div>
        </Group>
        <Group justify="space-between" mt="md" gap="xs" wrap="nowrap">
          <Badge size="xs" variant="default" color={app.category?.color ?? 'gray'}>
            {app.category?.name ?? '未分类'}
          </Badge>
          <Text size="xs" truncate>
            {host}
          </Text>
        </Group>
      </Paper>
    </Link>
  );
}

export function AppsDirectoryPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const query = useQuery({
    queryKey: ['home-apps'],
    queryFn: () => listApps({ page: 1, pageSize: 100 }),
    staleTime: 30_000,
  });
  const apps = useMemo(() => query.data?.items ?? [], [query.data?.items]);
  const needle = search.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      apps
        .filter((app) =>
          !needle
            ? true
            : [app.name, app.description, app.url, app.category?.name]
                .filter(Boolean)
                .join('\n')
                .toLowerCase()
                .includes(needle),
        )
        .sort(
          (a, b) =>
            Number(b.isFavorite) - Number(a.isFavorite) || a.name.localeCompare(b.name, 'zh-CN'),
        ),
    [apps, needle],
  );

  return (
    <div
      className="flex h-full min-h-0 flex-col overflow-hidden bg-[var(--ws-subtle)]"
      style={{ paddingTop: 'var(--ws-header-height)' }}
    >
      <AppHeader onOpenApp={(app) => navigate(`/?open=${encodeURIComponent(app.id)}`)} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <main className="mx-auto w-full max-w-[1440px] px-5 pb-10 pt-6 md:px-8">
          <Group justify="space-between" align="flex-end" gap="lg" mb="lg">
            <div>
              <Title order={1}>应用列表</Title>
              <Text size="sm" mt={6}>
                这里只显示你有权限访问的应用，点击应用会在首页标签页中打开。
              </Text>
            </div>
            <TextInput
              w={{ base: '100%', md: 300 }}
              leftSection={<IconSearch size={16} />}
              placeholder="在应用列表中筛选…"
              aria-label="筛选应用列表"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
            />
          </Group>
          {query.isPending ? (
            <LoadingState label="正在加载应用…" />
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<IconAppWindow size={22} />}
              title={needle ? '没有匹配的应用' : '还没有可访问的应用'}
              description={
                needle ? '试试其他关键词。' : '管理员添加应用并授权给你的群组后，会显示在这里。'
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((app) => (
                <PageAppCard key={app.id} app={app} />
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
