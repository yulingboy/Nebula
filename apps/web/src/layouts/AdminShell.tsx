import { useEffect, useMemo, useState } from 'react';
import { Drawer, ScrollArea, Tooltip, UnstyledButton } from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { Outlet, useLocation } from 'react-router';
import { useCan } from '@/hooks/use-me';
import { getVisibleMenuSections } from '@/routes/config';
import { AppHeader } from './AppHeader';
import { Brand } from './Brand';
import { SidebarContent } from './SidebarContent';

export function AdminShell() {
  const can = useCan();
  const { pathname } = useLocation();
  const narrow = useMediaQuery('(max-width: 768px)');
  const isMobile = narrow === true;
  const [mobileOpen, { close: closeMobile, open: openMobile }] = useDisclosure(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('workspace-sidebar-collapsed') === '1';
    } catch {
      return false;
    }
  });

  const visibleSections = useMemo(() => getVisibleMenuSections(can), [can]);

  useEffect(() => {
    try {
      window.localStorage.setItem('workspace-sidebar-collapsed', collapsed ? '1' : '0');
    } catch {
      // 忽略存储失败。
    }
  }, [collapsed]);

  return (
    <div className="ws-viewport" data-collapsed={collapsed} data-mobile={isMobile}>
      <AppHeader isMobile={isMobile} onOpenMobile={openMobile} />

      {!isMobile ? (
        <aside className="ws-sidebar fixed bottom-0 left-0 z-40 flex flex-col overflow-hidden border-r transition-[width] duration-200">
          <div className="min-h-0 flex-1">
            <SidebarContent sections={visibleSections} collapsed={collapsed} pathname={pathname} />
          </div>
          <div className="shrink-0 border-t p-2">
            <Tooltip label="展开侧边栏" disabled={!collapsed} position="right">
              <UnstyledButton
                aria-label={collapsed ? '展开侧边栏' : '折叠侧边栏'}
                onClick={() => setCollapsed((value) => !value)}
                className={`flex h-9 w-full items-center rounded-md px-2 text-sm text-[var(--mantine-color-dimmed)] hover:bg-[var(--mantine-color-default-hover)] ${
                  collapsed ? 'justify-center' : 'gap-2'
                }`}
              >
                {collapsed ? <IconChevronRight size={16} /> : <IconChevronLeft size={16} />}
                {collapsed ? null : <span>收起侧栏</span>}
              </UnstyledButton>
            </Tooltip>
          </div>
        </aside>
      ) : null}

      <main className="ws-main box-border h-full overflow-hidden">
        <ScrollArea
          key={pathname}
          h="100%"
          type="hover"
          scrollbarSize={7}
          scrollbars="y"
          classNames={{ content: 'ws-main-content' }}
        >
          <Outlet />
        </ScrollArea>
      </main>

      <Drawer
        opened={isMobile && mobileOpen}
        onClose={closeMobile}
        position="left"
        size={260}
        padding={0}
        title={<Brand />}
        closeButtonProps={{ 'aria-label': '关闭导航' }}
      >
        <SidebarContent
          sections={visibleSections}
          collapsed={false}
          pathname={pathname}
          onNavigate={closeMobile}
        />
      </Drawer>
    </div>
  );
}
