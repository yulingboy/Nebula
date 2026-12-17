import { useMemo, useState } from 'react';
import { Badge, Button, Group, Paper, Text, TextInput, ThemeIcon, Title } from '@mantine/core';
import {
  IconAppWindow,
  IconArrowUpRight,
  IconLayoutDashboard,
  IconSearch,
  IconStarFilled,
} from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { listApps } from '@/api';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/ui';
import { useCan, useMe } from '@/hooks/use-me';
import { useSiteBranding } from '@/hooks/use-site-branding';
import { Brand } from '@/layouts/Brand';
import { greetingForHour, initials, safeExternalUrl } from '@/utils/format';
import type { AppItem } from '@/types';
import { HomeWidgetsSection } from '@/widgets/HomeWidgets';

function AppCard({ app }: { app: AppItem }) {
  const href = safeExternalUrl(app.url);
  let host = app.url;
  try {
    host = new URL(app.url).host;
  } catch {
    // 无法解析时保留原始 URL 文本。
  }

  const card = (
    <Paper
      p="lg"
      radius="lg"
      withBorder
      className="h-full transition-colors group-hover:border-[var(--mantine-primary-color-filled)]"
    >
      <Group wrap="nowrap" align="flex-start" gap="md">
        <ThemeIcon size={46} radius="md" variant="light" color={app.category?.color ?? 'brand'}>
          {app.icon ? (
            <img src={app.icon} alt="" className="h-7 w-7 object-contain" />
          ) : (
            <span className="text-base font-semibold">{initials(app.name)}</span>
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
          <Text size="xs" c="dimmed" mt={4} lineClamp={2}>
            {app.description || host}
          </Text>
        </div>
        <IconArrowUpRight
          size={16}
          className="mt-1 shrink-0 text-[var(--mantine-color-dimmed)] group-hover:text-[var(--mantine-primary-color-filled)]"
          aria-hidden
        />
      </Group>
      <Group justify="space-between" mt="md" gap="xs" wrap="nowrap">
        <Badge size="xs" variant="light" color={app.category?.color ?? 'gray'}>
          {app.category?.name ?? '未分类'}
        </Badge>
        <Text size="xs" c="dimmed" truncate>
          {host}
        </Text>
      </Group>
    </Paper>
  );

  if (!href) return card;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group block h-full text-[var(--mantine-color-text)] no-underline focus-visible:outline-none"
      aria-label={`打开 ${app.name}`}
    >
      {card}
    </a>
  );
}

function AppGridContent({
  canBrowse,
  query,
  search,
  setSearch,
  categoryId,
  setCategoryId,
  favoritesOnly,
  setFavoritesOnly,
  categories,
  apps,
}: {
  canBrowse: boolean;
  query: ReturnType<typeof useQuery<{ items: AppItem[] }>>;
  search: string;
  setSearch: (value: string) => void;
  categoryId: string | null;
  setCategoryId: (value: string | null) => void;
  favoritesOnly: boolean;
  setFavoritesOnly: (value: boolean) => void;
  categories: Array<{ id: string; name: string; color?: string | null; count: number }>;
  apps: AppItem[];
}) {
  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return apps
      .filter((app) => {
        if (favoritesOnly && !app.isFavorite) return false;
        if (categoryId && app.category?.id !== categoryId) return false;
        if (!needle) return true;
        return [app.name, app.description, app.url, app.category?.name]
          .filter(Boolean)
          .join('\n')
          .toLowerCase()
          .includes(needle);
      })
      .sort(
        (a, b) =>
          Number(b.isFavorite) - Number(a.isFavorite) || a.name.localeCompare(b.name, 'zh-CN'),
      );
  }, [apps, categoryId, favoritesOnly, search]);

  const clearFilters = () => {
    setSearch('');
    setCategoryId(null);
    setFavoritesOnly(false);
  };

  if (!canBrowse) {
    return (
      <EmptyState
        icon={<IconAppWindow size={22} />}
        title="当前账号没有应用访问权限"
        description="请联系管理员，为你的群组分配应用访问权限。"
      />
    );
  }
  if (query.isPending) return <LoadingState label="正在加载应用…" />;
  if (query.isError) {
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  }
  if (apps.length === 0) {
    return (
      <EmptyState
        icon={<IconAppWindow size={22} />}
        title="还没有可访问的应用"
        description="管理员添加应用并授权给你的群组后，会显示在这里。"
      />
    );
  }

  return (
    <>
      <Group gap="xs" wrap="wrap" mt="lg">
        <Button
          size="xs"
          variant={!categoryId && !favoritesOnly ? 'filled' : 'default'}
          aria-pressed={!categoryId && !favoritesOnly}
          onClick={() => {
            setCategoryId(null);
            setFavoritesOnly(false);
          }}
        >
          全部
        </Button>
        {categories.map((category) => (
          <Button
            key={category.id}
            size="xs"
            variant={categoryId === category.id ? 'filled' : 'default'}
            aria-pressed={categoryId === category.id}
            leftSection={<span>{category.name}</span>}
            onClick={() => {
              setCategoryId(category.id);
              setFavoritesOnly(false);
            }}
          >
            {category.count}
          </Button>
        ))}
        <Button
          size="xs"
          variant={favoritesOnly ? 'filled' : 'default'}
          aria-pressed={favoritesOnly}
          leftSection={<IconStarFilled size={13} />}
          onClick={() => {
            setFavoritesOnly(!favoritesOnly);
            setCategoryId(null);
          }}
        >
          我的收藏
        </Button>
      </Group>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<IconSearch size={22} />}
          title="没有匹配的应用"
          description="试试其他关键词，或者清除筛选条件。"
          action={
            <Button size="xs" variant="default" onClick={clearFilters}>
              清除筛选
            </Button>
          }
        />
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((app) => (
            <AppCard key={app.id} app={app} />
          ))}
        </div>
      )}
    </>
  );
}

export function HomePage() {
  const me = useMe();
  const can = useCan();
  const branding = useSiteBranding();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const canBrowse = can('app:list');
  const query = useQuery({
    queryKey: ['home-apps'],
    queryFn: () => listApps({ page: 1, pageSize: 100 }),
    enabled: canBrowse,
  });
  const apps = useMemo(() => query.data?.items ?? [], [query.data?.items]);
  const categories = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; color?: string | null; count: number }
    >();
    for (const app of apps) {
      if (!app.category) continue;
      const current = map.get(app.category.id);
      map.set(app.category.id, {
        ...app.category,
        count: (current?.count ?? 0) + 1,
      });
    }
    return [...map.values()].sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'),
    );
  }, [apps]);

  const dateText = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date());

  return (
    <div className="h-full overflow-y-auto bg-[var(--ws-subtle)]">
      <header className="sticky top-0 z-20 border-b border-[var(--mantine-color-default-border)] bg-[var(--mantine-color-body)]">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-3 px-5 md:px-8">
          <Brand />
          <div className="flex-1" />
          <Button
            component={Link}
            to="/admin"
            size="sm"
            variant="default"
            leftSection={<IconLayoutDashboard size={15} />}
          >
            管理后台
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] px-5 pb-10 pt-6 md:px-8">
        <section className="rounded-2xl border border-[var(--mantine-color-default-border)] bg-[var(--mantine-color-body)] px-5 py-5 md:px-6">
          <Group justify="space-between" align="flex-end" gap="lg" wrap="wrap">
            <div className="min-w-0">
              <Text size="xs" c="dimmed">
                {dateText}
              </Text>
              <Title order={1} mt={4} fw={700} fz={{ base: 28, md: 34 }}>
                {greetingForHour()}，{me.user.name}
              </Title>
              <Text size="sm" c="dimmed" mt={6}>
                {branding.description}。搜索并打开你有权访问的应用。
              </Text>
            </div>
            <TextInput
              w={{ base: '100%', md: 360 }}
              size="md"
              radius="md"
              leftSection={<IconSearch size={18} />}
              placeholder="搜索应用名称、描述、网址或分类…"
              aria-label="搜索应用"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
            />
          </Group>
        </section>

        <HomeWidgetsSection />

        <section className="mt-7">
          <Group justify="space-between" align="baseline" mb="xs">
            <Title order={2} fw={600}>
              我的应用
            </Title>
            <Text size="sm" c="dimmed">
              {apps.length > 0 ? `共 ${apps.length} 个可用应用` : null}
            </Text>
          </Group>
          <AppGridContent
            canBrowse={canBrowse}
            query={query}
            search={search}
            setSearch={setSearch}
            categoryId={categoryId}
            setCategoryId={setCategoryId}
            favoritesOnly={favoritesOnly}
            setFavoritesOnly={setFavoritesOnly}
            categories={categories}
            apps={apps}
          />
        </section>
      </main>
    </div>
  );
}
