import { useReducer, useEffect, useEffectEvent, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { matchPath, useLocation, useNavigate } from 'react-router';
import { appCatalog } from '@/api/workspace/app-catalog';
import { safeExternalUrl } from '@/utils/format';
import { normalizeChildPath } from '@/utils/iframe-bridge';
import type { CatalogApp } from '@/types';
import {
  workspaceReducer,
  restoreTabs,
  tabUrl,
  type AppTab,
  type WorkspaceState,
} from './workspace';

const TABS_STORAGE_PREFIX = 'workspace-home-tabs:';
function readWorkspace(key: string): WorkspaceState {
  try {
    return { tabs: restoreTabs(window.localStorage.getItem(key) ?? '[]'), activeId: null };
  } catch {
    return { tabs: [], activeId: null };
  }
}

export function useWorkspace(userId: string, canBrowse: boolean) {
  const tabsStorageKey = TABS_STORAGE_PREFIX + userId;
  const [state, dispatch] = useReducer(workspaceReducer, tabsStorageKey, readWorkspace);
  const { tabs: openTabs, activeId: activeTabId } = state;
  const activeTab = openTabs.find((tab) => tab.id === activeTabId) ?? null;
  const activeApp = activeTab?.kind === 'app' ? activeTab : null;
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    try {
      window.localStorage.setItem(
        tabsStorageKey,
        JSON.stringify(openTabs, (key, value) =>
          key === 'src' || key === 'loaded' ? undefined : value,
        ),
      );
    } catch {
      // 存储不可用时仅保留当前会话的标签。
    }
  }, [openTabs, tabsStorageKey]);

  const query = useQuery({
    ...appCatalog,
    enabled: canBrowse,
  });
  const apps = useMemo(() => query.data?.items ?? [], [query.data?.items]);

  // 仅用成功加载的授权目录校正本地快照。网络失败时保留已打开的标签。
  useEffect(() => {
    if (!canBrowse || query.isSuccess) dispatch({ type: 'catalog', apps, canBrowse });
  }, [apps, canBrowse, query.isSuccess]);
  const savedTab = useEffectEvent((slug: string) =>
    openTabs.find((tab): tab is AppTab => tab.kind === 'app' && tab.slug === slug),
  );

  function closeAppTab(id: string) {
    const action = { type: 'close', id } as const;
    if (activeTabId === id) {
      const next = workspaceReducer(state, action);
      void navigate(tabUrl(next.tabs.find((t) => t.id === next.activeId) ?? null));
    }
    dispatch(action);
  }
  // 浏览器 URL 是工作区状态的来源：刷新、前进后退、直接访问都会恢复对应 tab。
  useEffect(() => {
    if (location.pathname === '/') {
      dispatch({ type: 'home' });
      return;
    }
    if (location.pathname === '/apps') {
      if (!canBrowse) {
        void navigate('/', { replace: true });
        return;
      }
      dispatch({ type: 'directory' });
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
    if (query.isPending || (query.isError && !query.data)) return;
    const previous = savedTab(match.params.slug);
    const app = previous
      ? apps.find((item) => item.id === previous.id)
      : apps.find((item) => item.slug === match.params.slug);
    if (!app || !safeExternalUrl(app.url)) {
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
    dispatch({ type: 'open', app, path: childPath });
  }, [
    apps,
    canBrowse,
    location.pathname,
    location.search,
    location.hash,
    navigate,

    query.isPending,
    query.isError,
    query.data,
  ]);

  const showRouteLoader = activeApp ? !activeApp.loaded : location.pathname !== '/';
  const goToApp = (app: CatalogApp) => {
    const existing = openTabs.find((tab): tab is AppTab => tab.id === app.id && tab.kind === 'app');
    void navigate(`/apps/${encodeURIComponent(app.slug)}${existing?.path ?? ''}`);
  };
  const goToApps = () => void navigate('/apps');

  return {
    state,
    dispatch,
    activeApp,
    activeTab,
    showRouteLoader,
    closeAppTab,
    goToApp,
    goToApps,
    apps,
    query,
  };
}
