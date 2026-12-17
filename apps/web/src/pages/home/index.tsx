import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Paper,
  Text,
  ThemeIcon,
  Title,
  UnstyledButton,
} from '@mantine/core';
import {
  IconAppWindow,
  IconArrowUpRight,
  IconExternalLink,
  IconHome,
  IconSearch,
  IconStarFilled,
  IconX,
} from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { listApps } from '@/api';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/ui';
import { useCan, useMe } from '@/hooks/use-me';
import { useSiteBranding } from '@/hooks/use-site-branding';
import { AppHeader } from '@/layouts/AppHeader';
import { greetingForHour, initials, safeExternalUrl } from '@/utils/format';
import type { AppItem } from '@/types';
import { HomeWidgetsSection } from '@/widgets/HomeWidgets';

interface OpenAppTab {
  id: string;
  name: string;
  url: string;
  icon?: string | null;
}

const TABS_STORAGE_PREFIX = 'workspace-home-tabs:';

function AppCard({ app, onOpen }: { app: AppItem; onOpen: (app: AppItem) => void }) {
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

  return (
    <UnstyledButton
      type="button"
      onClick={() => onOpen(app)}
      className="group block h-full w-full text-left focus-visible:outline-none"
      aria-label={`打开 ${app.name}`}
    >
      {card}
    </UnstyledButton>
  );
}

function AppGridContent({
  canBrowse,
  query,
  categoryId,
  setCategoryId,
  favoritesOnly,
  setFavoritesOnly,
  categories,
  apps,
  onOpenApp,
}: {
  canBrowse: boolean;
  query: ReturnType<typeof useQuery<{ items: AppItem[] }>>;
  categoryId: string | null;
  setCategoryId: (value: string | null) => void;
  favoritesOnly: boolean;
  setFavoritesOnly: (value: boolean) => void;
  categories: Array<{ id: string; name: string; color?: string | null; count: number }>;
  apps: AppItem[];
  onOpenApp: (app: AppItem) => void;
}) {
  const filtered = useMemo(() => {
    return apps
      .filter((app) => {
        if (favoritesOnly && !app.isFavorite) return false;
        if (categoryId && app.category?.id !== categoryId) return false;
        return true;
      })
      .sort(
        (a, b) =>
          Number(b.isFavorite) - Number(a.isFavorite) || a.name.localeCompare(b.name, 'zh-CN'),
      );
  }, [apps, categoryId, favoritesOnly]);

  const clearFilters = () => {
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
            <AppCard key={app.id} app={app} onOpen={onOpenApp} />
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
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const tabsStorageKey = `${TABS_STORAGE_PREFIX}${me.user.id}`;
  const [openTabs, setOpenTabs] = useState<OpenAppTab[]>(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(tabsStorageKey) ?? '[]') as unknown;
      if (!Array.isArray(saved)) return [];
      return saved.filter(
        (tab): tab is OpenAppTab =>
          Boolean(tab) &&
          typeof (tab as OpenAppTab).id === 'string' &&
          typeof (tab as OpenAppTab).name === 'string' &&
          typeof (tab as OpenAppTab).url === 'string',
      );
    } catch {
      return [];
    }
  });
  const [activeAppId, setActiveAppId] = useState<string | null>(null);
  const activeApp = openTabs.find((tab) => tab.id === activeAppId) ?? null;

  useEffect(() => {
    try {
      window.localStorage.setItem(tabsStorageKey, JSON.stringify(openTabs));
    } catch {
      // 存储不可用时仅保留当前会话的标签。
    }
  }, [openTabs, tabsStorageKey]);

  const openApp = useCallback((app: AppItem) => {
    const url = safeExternalUrl(app.url);
    if (!url) return;
    setOpenTabs((current) => {
      if (current.some((tab) => tab.id === app.id)) return current;
      return [...current, { id: app.id, name: app.name, url, icon: app.icon }];
    });
    setActiveAppId(app.id);
  }, []);
  const closeAppTab = (id: string) => {
    const index = openTabs.findIndex((tab) => tab.id === id);
    const next = openTabs.filter((tab) => tab.id !== id);
    setOpenTabs(next);
    if (activeAppId === id) {
      setActiveAppId(index > 0 ? (next[index - 1]?.id ?? null) : null);
    }
  };

  const canBrowse = can('app:list');
  const query = useQuery({
    queryKey: ['home-apps'],
    queryFn: () => listApps({ page: 1, pageSize: 100 }),
    enabled: canBrowse,
  });
  const apps = useMemo(() => query.data?.items ?? [], [query.data?.items]);
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const requested = searchParams.get('open');
    if (!requested || query.isPending) return;
    const requestedApp = apps.find((app) => app.id === requested);
    if (requestedApp) openApp(requestedApp);
    const next = new URLSearchParams(searchParams);
    next.delete('open');
    setSearchParams(next, { replace: true });
  }, [apps, openApp, query.isPending, searchParams, setSearchParams]);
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
    <div
      className="flex h-full min-h-0 flex-col overflow-hidden bg-[var(--ws-subtle)]"
      style={{ paddingTop: 'var(--ws-header-height)' }}
    >
      <AppHeader onOpenApp={openApp} />
      <div className="shrink-0 border-b border-[var(--mantine-color-default-border)] bg-[var(--mantine-color-body)]">
        <div className="mx-auto flex h-12 max-w-[1440px] items-center px-5 md:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto rounded-xl bg-[var(--ws-subtle)] p-1">
            <button
              type="button"
              onClick={() => setActiveAppId(null)}
              aria-current={activeAppId === null ? 'page' : undefined}
              className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm transition-colors ${
                activeAppId === null
                  ? 'bg-[var(--mantine-color-body)] font-medium text-[var(--mantine-color-text)] shadow-sm'
                  : 'text-[var(--mantine-color-dimmed)] hover:bg-[var(--mantine-color-body)] hover:text-[var(--mantine-color-text)]'
              }`}
            >
              <IconHome size={15} />
              首页
            </button>
            {openTabs.map((tab) => (
              <div
                key={tab.id}
                className={`flex h-8 max-w-[250px] shrink-0 items-center rounded-lg transition-colors ${
                  activeAppId === tab.id
                    ? 'bg-[var(--mantine-color-body)] text-[var(--mantine-color-text)] shadow-sm'
                    : 'text-[var(--mantine-color-dimmed)] hover:bg-[var(--mantine-color-body)] hover:text-[var(--mantine-color-text)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveAppId(tab.id)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 px-2.5 py-1.5 text-sm"
                  aria-label={`打开 ${tab.name} 标签页`}
                  aria-current={activeAppId === tab.id ? 'page' : undefined}
                >
                  {tab.icon ? (
                    <img src={tab.icon} alt="" className="h-4 w-4 object-contain" />
                  ) : (
                    <IconAppWindow size={15} />
                  )}
                  <span className="max-w-[170px] truncate">{tab.name}</span>
                </button>
                <ActionIcon
                  size="xs"
                  variant="transparent"
                  color="gray"
                  aria-label={`关闭 ${tab.name}`}
                  onClick={() => closeAppTab(tab.id)}
                  className="mr-1 shrink-0"
                >
                  <IconX size={13} />
                </ActionIcon>
              </div>
            ))}
          </div>
        </div>
      </div>
      {activeApp ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--mantine-color-default-border)] bg-[var(--mantine-color-body)] px-4 py-1.5">
            <Text size="xs" truncate>
              {activeApp.name} · {activeApp.url}
            </Text>
            <Button
              component="a"
              href={activeApp.url}
              target="_blank"
              rel="noopener noreferrer"
              size="xs"
              variant="default"
              leftSection={<IconExternalLink size={13} />}
            >
              新窗口打开
            </Button>
          </div>
          <iframe
            title={activeApp.name}
            src={activeApp.url}
            className="min-h-0 w-full flex-1 border-0 bg-white"
            allowFullScreen
          />
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <main className="mx-auto w-full max-w-[1440px] px-5 pb-10 pt-6 md:px-8">
            <section className="rounded-2xl border border-[var(--mantine-color-default-border)] bg-[var(--mantine-color-body)] px-5 py-5 md:px-6">
              <Text size="xs" c="dimmed">
                {dateText}
              </Text>
              <Title order={1} mt={4} fw={700} fz={{ base: 28, md: 34 }}>
                {greetingForHour()}，{me.user.name}
              </Title>
              <Text size="sm" c="dimmed" mt={6}>
                {branding.description}。通过右上角搜索查找可访问的应用。
              </Text>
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
                categoryId={categoryId}
                setCategoryId={setCategoryId}
                favoritesOnly={favoritesOnly}
                setFavoritesOnly={setFavoritesOnly}
                categories={categories}
                apps={apps}
                onOpenApp={openApp}
              />
            </section>
          </main>
        </div>
      )}
    </div>
  );
}
