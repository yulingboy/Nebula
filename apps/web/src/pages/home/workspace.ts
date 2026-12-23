import type { CatalogApp } from '../../types';
import { safeExternalUrl } from '../../utils/format';
import { appFrameUrl, normalizeChildPath } from '../../utils/iframe-bridge';

export interface AppTab {
  kind: 'app';
  id: string;
  name: string;
  url: string;
  slug: string;
  icon?: string | null;
  path?: string;
  pageTitle?: string;
  // src 仅在首次打开或地址变更时创建，子页面导航不会触发重新加载。
  src?: string;
  loaded?: boolean;
}
const directory = { kind: 'app-list', id: 'apps-directory', name: '应用列表' } as const;
export type WorkspaceTab = AppTab | typeof directory;
export type WorkspaceState = { tabs: WorkspaceTab[]; activeId: string | null };
export type WorkspaceAction =
  | { type: 'home' | 'directory' }
  | { type: 'catalog'; apps: CatalogApp[]; canBrowse: boolean }
  | { type: 'open'; app: CatalogApp; path?: string | null }
  | { type: 'close'; id: string }
  | { type: 'loaded'; id: string }
  | { type: 'route'; id: string; path: string; title: string };

export function restoreTabs(raw: string): WorkspaceTab[] {
  let saved: unknown;
  try {
    saved = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(saved)) return [];
  const tabs = new Map<string, WorkspaceTab>();
  for (const value of saved) {
    if (!value || typeof value !== 'object') continue;
    const tab = value as Record<string, unknown>;
    if (tab.kind === 'app-list') {
      tabs.set(directory.id, directory);
      continue;
    }
    if (
      typeof tab.id !== 'string' ||
      !tab.id ||
      tab.id === directory.id ||
      typeof tab.name !== 'string' ||
      typeof tab.url !== 'string'
    )
      continue;
    const url = safeExternalUrl(tab.url);
    if (!url) continue;
    tabs.set(tab.id, {
      kind: 'app',
      id: tab.id,
      name: tab.name,
      url,
      slug: typeof tab.slug === 'string' ? tab.slug : '',
      icon: typeof tab.icon === 'string' ? tab.icon : null,
      path:
        typeof tab.path === 'string' ? (normalizeChildPath(url, tab.path) ?? undefined) : undefined,
      pageTitle: typeof tab.pageTitle === 'string' ? tab.pageTitle : undefined,
    });
  }
  return [...tabs.values()];
}

export function tabUrl(tab: WorkspaceTab | null) {
  if (!tab) return '/';
  if (tab.kind === 'app-list') return '/apps';
  return tab.slug ? `/apps/${encodeURIComponent(tab.slug)}${tab.path ?? ''}` : '/';
}

function appTab(app: CatalogApp, previous?: AppTab): AppTab | null {
  const url = safeExternalUrl(app.url);
  if (!url) return null;
  const same = previous?.url === url;
  return {
    kind: 'app',
    id: app.id,
    name: app.name,
    url,
    slug: app.slug,
    icon: app.iconUrl ?? app.icon,
    path: same ? previous.path : undefined,
    pageTitle: same ? previous.pageTitle : undefined,
    src: same ? previous.src : undefined,
    loaded: same ? previous.loaded : false,
  };
}

export function workspaceReducer(state: WorkspaceState, action: WorkspaceAction): WorkspaceState {
  const { tabs, activeId } = state;
  switch (action.type) {
    case 'home':
      return activeId === null ? state : { tabs, activeId: null };
    case 'directory':
      return {
        tabs: tabs.some((tab) => tab.kind === 'app-list') ? tabs : [...tabs, directory],
        activeId: directory.id,
      };
    case 'catalog': {
      if (!action.canBrowse) return { tabs: [], activeId: null };
      const byId = new Map(action.apps.map((app) => [app.id, app]));
      const next: WorkspaceTab[] = [];
      for (const tab of tabs) {
        if (tab.kind === 'app-list') {
          next.push(tab);
          continue;
        }
        const app = byId.get(tab.id);
        const updated = app && appTab(app, tab);
        if (updated) next.push(updated);
      }
      return { tabs: next, activeId: next.some((t) => t.id === activeId) ? activeId : null };
    }
    case 'open': {
      const previous = tabs.find((t) => t.id === action.app.id);
      if (previous?.kind === 'app-list') return state;
      const tab = appTab(action.app, previous);
      if (!tab) return state;
      const path = normalizeChildPath(tab.url, action.path);
      if (path && path !== tab.path) {
        tab.path = path;
        tab.pageTitle = undefined;
      }
      tab.src ??= appFrameUrl(tab.url, tab.path);
      return {
        tabs: previous ? tabs.map((t) => (t === previous ? tab : t)) : [...tabs, tab],
        activeId: tab.id,
      };
    }
    case 'close': {
      const index = tabs.findIndex((tab) => tab.id === action.id);
      if (index < 0) return state;
      const next = tabs.filter((tab) => tab.id !== action.id);
      return {
        tabs: next,
        activeId:
          activeId === action.id ? ((next[index - 1] ?? next[index])?.id ?? null) : activeId,
      };
    }
    case 'loaded':
    case 'route': {
      const tab = tabs.find((t) => t.id === action.id);
      if (tab?.kind !== 'app' || !tab.src) return state;
      if (
        action.type === 'loaded'
          ? tab.loaded
          : tab.path === action.path && tab.pageTitle === action.title
      )
        return state;
      const change =
        action.type === 'loaded'
          ? { loaded: true }
          : { path: action.path, pageTitle: action.title };
      return { activeId, tabs: tabs.map((t) => (t === tab ? { ...tab, ...change } : t)) };
    }
  }
}
