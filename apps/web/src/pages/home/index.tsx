import { AppIcon } from '@/components/common/AppIcon';
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { NEBULA_BRIDGE_VERSION, NEBULA_HOST_SOURCE, isNebulaAppMessage } from '@workspace/app-sdk';
import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Loader,
  Paper,
  Text,
  ThemeIcon,
  Title,
  UnstyledButton,
} from '@mantine/core';
import {
  IconAppWindow,
  IconArrowUpRight,
  IconHome,
  IconSearch,
  IconStarFilled,
  IconX,
} from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { matchPath, useLocation, useNavigate } from 'react-router';
import { appCatalog } from '@/api/workspace/app-catalog';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/ui';
import { useCan, useMe } from '@/hooks/use-me';
import { useSiteBranding } from '@/hooks/use-site-branding';
import { AppHeader } from '@/layouts/AppHeader';
import { greetingForHour, initials, safeExternalUrl } from '@/utils/format';
import { appFrameUrl, appOrigin, normalizeChildPath } from '@/utils/iframe-bridge';
import type { AppItem } from '@/types';
import { AppsDirectoryContent } from '@/pages/apps';
import { HomeWidgetsSection } from '@/widgets/HomeWidgets';

type WorkspaceTab =
  | {
      id: string;
      name: string;
      kind: 'app';
      url: string;
      slug: string;
      icon?: string | null;
      path?: string;
      pageTitle?: string;
    }
  | { id: string; name: string; kind: 'app-list' };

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
          <AppIcon src={app.iconUrl ?? app.icon} size={28}>
            <span className="text-base font-semibold">{initials(app.name)}</span>
          </AppIcon>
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
  const [openTabs, setOpenTabs] = useState<WorkspaceTab[]>(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(tabsStorageKey) ?? '[]') as unknown;
      if (!Array.isArray(saved)) return [];
      return saved.flatMap<WorkspaceTab>((value) => {
        const tab = value as {
          id?: unknown;
          name?: unknown;
          kind?: unknown;
          url?: unknown;
          icon?: unknown;
          slug?: unknown;
          path?: unknown;
          pageTitle?: unknown;
        };
        if (typeof tab.id !== 'string' || typeof tab.name !== 'string') return [];
        if (tab.kind === 'app-list') {
          return [{ id: tab.id, name: tab.name, kind: 'app-list' as const }];
        }
        if (typeof tab.url !== 'string') return [];
        const path = typeof tab.path === 'string' ? normalizeChildPath(tab.url, tab.path) : null;
        return [
          {
            id: tab.id,
            name: tab.name,
            kind: 'app' as const,
            url: tab.url,
            slug: typeof tab.slug === 'string' ? tab.slug : '',
            icon: typeof tab.icon === 'string' ? tab.icon : null,
            path: path ?? undefined,
            pageTitle: typeof tab.pageTitle === 'string' ? tab.pageTitle : undefined,
          },
        ];
      });
    } catch {
      return [];
    }
  });
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [loadedAppIds, setLoadedAppIds] = useState<Set<string>>(() => new Set());
  const activeTab = openTabs.find((tab) => tab.id === activeTabId) ?? null;
  const activeApp = activeTab?.kind === 'app' ? activeTab : null;
  const iframeRefs = useRef<Map<string, HTMLIFrameElement>>(new Map());
  const mountedAppIdsRef = useRef<Set<string>>(new Set());
  const frameSrcByIdRef = useRef<Map<string, string>>(new Map());
  const redirectingRef = useRef(false);
  const navigate = useNavigate();
  const location = useLocation();
  const markAppLoaded = useCallback((id: string) => {
    setLoadedAppIds((current) => {
      if (current.has(id)) return current;
      const next = new Set(current);
      next.add(id);
      return next;
    });
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(tabsStorageKey, JSON.stringify(openTabs));
    } catch {
      // 存储不可用时仅保留当前会话的标签。
    }
  }, [openTabs, tabsStorageKey]);

  const canBrowse = can('app:list');
  const query = useQuery({
    ...appCatalog,
    refetchOnWindowFocus: 'always',
    enabled: canBrowse,
  });
  const apps = useMemo(() => query.data?.items ?? [], [query.data?.items]);

  // 仅用成功加载的授权目录校正本地快照。网络失败时保留已打开的标签。
  const reconcileTabs = useEffectEvent(() => {
    const catalog = new Map(apps.map((app) => [app.id, app]));
    const reset = new Set<string>();
    const next: WorkspaceTab[] = [];
    for (const tab of openTabs) {
      if (tab.kind === 'app-list') {
        if (canBrowse) next.push(tab);
        continue;
      }
      const app = canBrowse ? catalog.get(tab.id) : undefined;
      const url = app && safeExternalUrl(app.url);
      if (!app || !url) {
        reset.add(tab.id);
        continue;
      }
      const moved = url !== tab.url;
      if (moved) reset.add(tab.id);
      next.push({
        ...tab,
        name: app.name,
        slug: app.slug,
        icon: app.iconUrl ?? app.icon,
        url,
        ...(moved ? { path: undefined, pageTitle: undefined } : {}),
      });
    }
    for (const id of reset) {
      mountedAppIdsRef.current.delete(id);
      frameSrcByIdRef.current.delete(id);
    }
    if (reset.size)
      setLoadedAppIds((current) => new Set([...current].filter((id) => !reset.has(id))));
    setOpenTabs(next);
  });
  useEffect(() => {
    if (!canBrowse || query.isSuccess) reconcileTabs();
  }, [apps, canBrowse, query.isSuccess]);

  const savedTab = useEffectEvent((slug: string) =>
    openTabs.find(
      (tab): tab is Extract<WorkspaceTab, { kind: 'app' }> =>
        tab.kind === 'app' && tab.slug === slug,
    ),
  );

  const openApp = useCallback((app: AppItem, initialPath?: string | null) => {
    const url = safeExternalUrl(app.url);
    if (!url) return;
    const path = normalizeChildPath(url, initialPath);
    setOpenTabs((current) => {
      const existing = current.find((tab) => tab.id === app.id);
      if (existing) {
        if (existing.kind !== 'app') return current;
        const nextPath = path ?? existing.path;
        const pathChanged = Boolean(path) && path !== existing.path;
        if (
          existing.slug === app.slug &&
          existing.url === url &&
          existing.name === app.name &&
          nextPath === existing.path
        ) {
          return current;
        }
        return current.map((tab) =>
          tab.id === app.id && tab.kind === 'app'
            ? {
                ...tab,
                name: app.name,
                slug: app.slug,
                url,
                path: nextPath,
                ...(pathChanged ? { pageTitle: undefined } : {}),
              }
            : tab,
        );
      }
      return [
        ...current,
        {
          id: app.id,
          name: app.name,
          kind: 'app',
          url,
          slug: app.slug,
          icon: app.iconUrl ?? app.icon,
          path: path ?? undefined,
        },
      ];
    });
    setActiveTabId(app.id);
  }, []);

  const openAppsTab = useCallback(() => {
    const id = 'apps-directory';
    setOpenTabs((current) => {
      if (current.some((tab) => tab.kind === 'app-list')) return current;
      return [...current, { id, name: '应用列表', kind: 'app-list' }];
    });
    setActiveTabId(id);
  }, []);

  const tabUrl = (tab: WorkspaceTab | null) => {
    if (!tab) return '/';
    if (tab.kind === 'app-list') return '/apps';
    const slug = tab.slug || apps.find((app) => app.id === tab.id)?.slug;
    if (!slug) return '/';
    return `/apps/${encodeURIComponent(slug)}${tab.path ?? ''}`;
  };

  const closeAppTab = (id: string) => {
    const index = openTabs.findIndex((tab) => tab.id === id);
    const next = openTabs.filter((tab) => tab.id !== id);
    mountedAppIdsRef.current.delete(id);
    frameSrcByIdRef.current.delete(id);
    setLoadedAppIds((current) => {
      if (!current.has(id)) return current;
      const next = new Set(current);
      next.delete(id);
      return next;
    });
    setOpenTabs(next);
    if (activeTabId === id) {
      const fallback = next[index - 1] ?? next[index] ?? null;
      setActiveTabId(fallback?.id ?? null);
      void navigate(tabUrl(fallback));
    }
  };

  // 浏览器 URL 是工作区状态的来源：刷新、前进后退、直接访问都会恢复对应 tab。
  useEffect(() => {
    if (location.pathname === '/') {
      setActiveTabId(null);
      return;
    }
    if (location.pathname === '/apps') {
      if (!canBrowse) {
        void navigate('/', { replace: true });
        return;
      }
      openAppsTab();
      return;
    }
    const match = matchPath('/apps/:slug/*', location.pathname);
    if (!match?.params.slug) {
      void navigate('/', { replace: true });
      return;
    }
    if (!canBrowse) {
      void navigate('/', { replace: true });
      return;
    }
    if (query.isPending || query.isError) return;
    const previous = savedTab(match.params.slug);
    const app = previous
      ? apps.find((item) => item.id === previous.id)
      : apps.find((item) => item.slug === match.params.slug);
    if (!app) {
      void navigate('/apps', { replace: true });
      return;
    }
    const splat = match.params['*'] ?? '';
    const moved = previous && previous.url !== safeExternalUrl(app.url);
    const childPath =
      !moved && (splat || location.search || location.hash || location.pathname.endsWith('/'))
        ? normalizeChildPath(app.url, `/${splat}${location.search}${location.hash}`)
        : undefined;
    if (moved || app.slug !== match.params.slug) {
      void navigate(`/apps/${encodeURIComponent(app.slug)}${childPath ?? ''}`, { replace: true });
    }
    openApp(app, childPath);
  }, [
    apps,
    canBrowse,
    location.pathname,
    location.search,
    location.hash,
    navigate,
    openApp,
    openAppsTab,
    query.isPending,
    query.isError,
  ]);

  const sendInitToFrame = (tab: Extract<WorkspaceTab, { kind: 'app' }>) => {
    const frame = iframeRefs.current.get(tab.id);
    if (!frame?.contentWindow) return;
    const origin = appOrigin(tab.url);
    if (!origin) return;
    frame.contentWindow.postMessage(
      {
        source: NEBULA_HOST_SOURCE,
        version: NEBULA_BRIDGE_VERSION,
        type: 'init',
        payload: {
          appId: tab.id,
          appName: tab.name,
          tabId: tab.id,
          path: tab.path ?? null,
        },
      },
      origin,
    );
  };

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const tabId = [...iframeRefs.current.entries()].find(
        ([, frame]) => frame.contentWindow === event.source,
      )?.[0];
      if (!tabId) return;
      const tab = openTabs.find((item) => item.id === tabId);
      if (!tab || tab.kind !== 'app') return;
      const origin = appOrigin(tab.url);
      if (!origin || event.origin !== origin) return;
      if (!isNebulaAppMessage(event.data)) return;

      if (event.data.type === 'ready') {
        markAppLoaded(tab.id);
        return;
      }

      if (event.data.type === 'route-change') {
        const path = normalizeChildPath(tab.url, event.data.payload.path);
        if (!path) return;
        const pageTitle = event.data.payload.title.trim().slice(0, 120) || tab.name;
        setOpenTabs((current) => {
          let changed = false;
          const next = current.map((item) => {
            if (item.id !== tab.id || item.kind !== 'app') return item;
            if (item.path === path && item.pageTitle === pageTitle) return item;
            changed = true;
            return { ...item, path, pageTitle };
          });
          return changed ? next : current;
        });
        // 只有当前激活的 iframe 才同步父页面 URL；隐藏的 iframe 只更新自己的记录。
        if (activeTabId === tab.id) {
          const slug = tab.slug || apps.find((item) => item.id === tab.id)?.slug;
          if (slug) void navigate(`/apps/${encodeURIComponent(slug)}${path}`, { replace: true });
        }
        return;
      }

      if (event.data.type === 'auth-required') {
        if (activeTabId !== tab.id || redirectingRef.current) return;
        redirectingRef.current = true;
        const slug = tab.slug || apps.find((item) => item.id === tab.id)?.slug;
        if (!slug) return;
        const path = normalizeChildPath(tab.url, event.data.payload.returnTo) ?? tab.path;
        const returnTo = `/apps/${encodeURIComponent(slug)}${path ?? ''}`;
        window.location.assign(`/login?redirect=${encodeURIComponent(returnTo)}&reauth=1`);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [activeTabId, apps, markAppLoaded, navigate, openTabs]);

  useEffect(() => {
    document.title = activeApp
      ? `${activeApp.pageTitle ? `${activeApp.pageTitle} · ` : ''}${activeApp.name} · ${branding.name}`
      : branding.name;
  }, [activeApp, branding.name]);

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
  const showRouteLoader = activeApp ? !loadedAppIds.has(activeApp.id) : location.pathname !== '/';

  // 应用 iframe 首次激活时快照初始地址；之后子路由只更新 URL，不重设 src。
  if (activeApp && !mountedAppIdsRef.current.has(activeApp.id)) {
    mountedAppIdsRef.current.add(activeApp.id);
    frameSrcByIdRef.current.set(activeApp.id, appFrameUrl(activeApp.url, activeApp.path));
  }
  const mountedAppTabs = openTabs.filter(
    (tab): tab is Extract<WorkspaceTab, { kind: 'app' }> =>
      tab.kind === 'app' && mountedAppIdsRef.current.has(tab.id),
  );

  const goToApp = (app: AppItem) => {
    const existing = openTabs.find(
      (tab): tab is Extract<WorkspaceTab, { kind: 'app' }> =>
        tab.id === app.id && tab.kind === 'app',
    );
    void navigate(`/apps/${encodeURIComponent(app.slug)}${existing?.path ?? ''}`);
  };
  const goToApps = () => void navigate('/apps');

  return (
    <div
      className="flex h-full min-h-0 flex-col overflow-hidden bg-[var(--ws-subtle)]"
      style={{ paddingTop: 'var(--ws-header-height)' }}
    >
      <AppHeader onOpenApp={goToApp} onOpenApps={goToApps} />
      <div className="shrink-0 border-b border-[var(--mantine-color-default-border)] bg-[var(--mantine-color-body)]">
        <div className="flex h-12 w-full items-center px-5 md:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto rounded-xl bg-[var(--ws-subtle)] p-1">
            <button
              type="button"
              onClick={() => {
                setActiveTabId(null);
                void navigate('/');
              }}
              aria-current={activeTabId === null ? 'page' : undefined}
              className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm transition-colors ${
                activeTabId === null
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
                  activeTabId === tab.id
                    ? 'bg-[var(--mantine-color-body)] text-[var(--mantine-color-text)] shadow-sm'
                    : 'text-[var(--mantine-color-dimmed)] hover:bg-[var(--mantine-color-body)] hover:text-[var(--mantine-color-text)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveTabId(tab.id);
                    void navigate(tabUrl(tab));
                  }}
                  className="flex min-w-0 flex-1 items-center gap-1.5 px-2.5 py-1.5 text-sm"
                  aria-label={`打开 ${tab.name} 标签页`}
                  aria-current={activeTabId === tab.id ? 'page' : undefined}
                >
                  <AppIcon src={tab.kind === 'app' && query.isSuccess ? tab.icon : null} size={16}>
                    <IconAppWindow size={15} />
                  </AppIcon>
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
      {mountedAppTabs.map((tab) => (
        <div
          key={JSON.stringify([tab.id, tab.url])}
          className="flex min-h-0 flex-1 flex-col"
          style={{
            display: activeTabId === tab.id && loadedAppIds.has(tab.id) ? 'flex' : 'none',
          }}
          aria-hidden={activeTabId === tab.id && loadedAppIds.has(tab.id) ? undefined : true}
        >
          <iframe
            ref={(node) => {
              if (node) iframeRefs.current.set(tab.id, node);
              else iframeRefs.current.delete(tab.id);
            }}
            title={tab.name}
            src={frameSrcByIdRef.current.get(tab.id)}
            className="min-h-0 w-full flex-1 border-0 bg-white"
            onLoad={() => {
              sendInitToFrame(tab);
              markAppLoaded(tab.id);
            }}
            allowFullScreen
          />
        </div>
      ))}
      {activeTab?.kind === 'app-list' ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <AppsDirectoryContent />
        </div>
      ) : showRouteLoader && query.isError && !activeApp ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : showRouteLoader ? (
        <div
          className="flex min-h-0 flex-1 items-center justify-center"
          role="status"
          aria-label="正在恢复工作区"
        >
          <Loader size="sm" />
        </div>
      ) : activeApp ? null : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <main className="w-full px-5 pb-10 pt-6 md:px-8">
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
                onOpenApp={goToApp}
              />
            </section>
          </main>
        </div>
      )}
    </div>
  );
}
