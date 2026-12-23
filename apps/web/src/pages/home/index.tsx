import { useEffect, useState } from 'react';
import { Group, Loader, Text, Title } from '@mantine/core';
import { ErrorState } from '@/components/common/ui';
import { useCan, useMe } from '@/hooks/use-me';
import { useSiteBranding } from '@/hooks/use-site-branding';
import { AppHeader } from '@/layouts/AppHeader';
import { greetingForHour } from '@/utils/format';
import { AppsDirectoryContent } from '@/pages/apps';
import { HomeWidgetsSection } from '@/widgets/HomeWidgets';
import { AppGrid } from './AppGrid';
import { WorkspaceTabs } from './WorkspaceTabs';
import { AppFrameHost } from './AppFrameHost';
import { useWorkspace } from './use-workspace';

export function HomePage() {
  const me = useMe();
  return <HomeWorkspace key={me.user.id} user={me.user} />;
}

function HomeWorkspace({ user }: { user: ReturnType<typeof useMe>['user'] }) {
  const can = useCan();
  const branding = useSiteBranding();
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const canBrowse = can('app:list');
  const {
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
  } = useWorkspace(user.id, canBrowse);
  useEffect(() => {
    document.title = activeApp
      ? `${activeApp.pageTitle ? `${activeApp.pageTitle} · ` : ''}${activeApp.name} · ${branding.name}`
      : branding.name;
  }, [activeApp, branding.name]);

  const dateText = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date());
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[var(--ws-subtle)] pt-[var(--ws-header-height)]">
      <AppHeader onOpenApp={goToApp} onOpenApps={goToApps} />
      <WorkspaceTabs {...state} showIcons={query.isSuccess} closeAppTab={closeAppTab} />
      <AppFrameHost {...state} dispatch={dispatch} />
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
              <Text size="xs">{dateText}</Text>
              <Title order={1} mt={4} fw={700} fz={{ base: 28, md: 34 }}>
                {greetingForHour()}，{user.name}
              </Title>
              <Text size="sm" mt={6}>
                {branding.description}。通过右上角搜索查找可访问的应用。
              </Text>
            </section>

            <HomeWidgetsSection />

            <section className="mt-7">
              <Group justify="space-between" align="baseline" mb="xs">
                <Title order={2} fw={600}>
                  我的应用
                </Title>
                <Text size="sm">{apps.length > 0 ? `共 ${apps.length} 个可用应用` : null}</Text>
              </Group>
              <AppGrid
                canBrowse={canBrowse}
                query={query}
                categoryId={categoryId}
                setCategoryId={setCategoryId}
                favoritesOnly={favoritesOnly}
                setFavoritesOnly={setFavoritesOnly}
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
