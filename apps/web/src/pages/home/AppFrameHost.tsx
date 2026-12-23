import { type Dispatch, useEffect, useRef } from 'react';
import { NEBULA_BRIDGE_VERSION, NEBULA_HOST_SOURCE, isNebulaAppMessage } from '@workspace/app-sdk';
import { useNavigate } from 'react-router';
import { appOrigin, normalizeChildPath } from '@/utils/iframe-bridge';
import { type AppTab, type WorkspaceState, type WorkspaceAction } from './workspace';

export function AppFrameHost({
  tabs: openTabs,
  activeId: activeTabId,
  dispatch,
}: WorkspaceState & { dispatch: Dispatch<WorkspaceAction> }) {
  const navigate = useNavigate();
  const iframeRefs = useRef<Map<string, HTMLIFrameElement>>(new Map());
  const redirectingRef = useRef(false);
  const sendInitToFrame = (tab: AppTab) => {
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
        dispatch({ type: 'loaded', id: tab.id });
        return;
      }

      if (event.data.type === 'route-change') {
        const path = normalizeChildPath(tab.url, event.data.payload.path);
        if (!path) return;
        const pageTitle = event.data.payload.title.trim().slice(0, 120) || tab.name;
        dispatch({ type: 'route', id: tab.id, path, title: pageTitle });
        // 只有当前激活的 iframe 才同步父页面 URL；隐藏的 iframe 只更新自己的记录。
        if (activeTabId === tab.id) {
          const slug = tab.slug;
          if (slug) void navigate(`/apps/${encodeURIComponent(slug)}${path}`, { replace: true });
        }
        return;
      }

      if (event.data.type === 'auth-required') {
        if (activeTabId !== tab.id || redirectingRef.current) return;
        redirectingRef.current = true;
        const slug = tab.slug;
        if (!slug) return;
        const path = normalizeChildPath(tab.url, event.data.payload.returnTo) ?? tab.path;
        const returnTo = `/apps/${encodeURIComponent(slug)}${path ?? ''}`;
        window.location.assign(`/login?redirect=${encodeURIComponent(returnTo)}&reauth=1`);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [activeTabId, dispatch, navigate, openTabs]);
  const mountedAppTabs = openTabs.filter((tab): tab is AppTab => tab.kind === 'app' && !!tab.src);
  return (
    <>
      {mountedAppTabs.map((tab) => (
        <div
          key={JSON.stringify([tab.id, tab.url])}
          className={
            activeTabId === tab.id && tab.loaded ? 'flex min-h-0 flex-1 flex-col' : 'hidden'
          }
          aria-hidden={activeTabId === tab.id && tab.loaded ? undefined : true}
        >
          <iframe
            ref={(node) => {
              if (node) iframeRefs.current.set(tab.id, node);
              else iframeRefs.current.delete(tab.id);
            }}
            title={tab.name}
            src={tab.src}
            className="min-h-0 w-full flex-1 border-0 bg-white"
            onLoad={() => {
              sendInitToFrame(tab);
              dispatch({ type: 'loaded', id: tab.id });
            }}
            allowFullScreen
          />
        </div>
      ))}
    </>
  );
}
