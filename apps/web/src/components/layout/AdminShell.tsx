import { useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Avatar,
  Box,
  Burger,
  Divider,
  Drawer,
  Group,
  Menu,
  Text,
  Tooltip,
  UnstyledButton,
  useMantineColorScheme,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import {
  IconChevronLeft,
  IconChevronRight,
  IconDeviceDesktop,
  IconLogout,
  IconLock,
  IconMoon,
  IconSun,
  IconUserCircle,
} from '@tabler/icons-react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { authClient } from '@/lib/auth-client';
import { queryClient } from '@/lib/query-client';
import { useCan, useMe } from '@/hooks/use-me';
import { getVisibleMenuSections } from '@/routes/config';
import { Brand } from './Brand';
import { MenuSearch } from './MenuSearch';
import { ChangePasswordModal } from './ChangePasswordModal';
import { SidebarContent } from './SidebarContent';

export function AdminShell() {
  const me = useMe();
  const can = useCan();
  const navigate = useNavigate();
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
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const { colorScheme, setColorScheme } = useMantineColorScheme();

  const visibleSections = useMemo(() => getVisibleMenuSections(can), [can]);
  const visibleItems = visibleSections.flatMap((section) =>
    section.items.map((item) => ({ ...item, section: section.label })),
  );
  const searchResults = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return [];
    return visibleItems.filter((item) => item.label.toLowerCase().includes(term)).slice(0, 6);
  }, [search, visibleItems]);

  useEffect(() => {
    if (isMobile) setCollapsed(false);
  }, [isMobile]);

  useEffect(() => {
    try {
      window.localStorage.setItem('workspace-sidebar-collapsed', collapsed ? '1' : '0');
    } catch {
      // 忽略存储失败。
    }
  }, [collapsed]);

  const handleLogout = async () => {
    await authClient.signOut();
    queryClient.clear();
    await navigate('/login', { replace: true });
  };

  const themeIcon =
    colorScheme === 'dark' ? (
      <IconMoon size={17} />
    ) : colorScheme === 'light' ? (
      <IconSun size={17} />
    ) : (
      <IconDeviceDesktop size={17} />
    );

  return (
    <div className="ws-viewport">
      <header
        className="fixed inset-x-0 top-0 z-50 flex items-center gap-3 border-b px-3"
        style={{
          height: 'var(--ws-header-height)',
          background: 'var(--mantine-color-body)',
          borderColor: 'var(--ws-border)',
        }}
      >
        {isMobile ? (
          <Burger opened={false} size="sm" aria-label="打开导航" onClick={openMobile} />
        ) : (
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={collapsed ? '展开侧边栏' : '折叠侧边栏'}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? <IconChevronRight size={17} /> : <IconChevronLeft size={17} />}
          </ActionIcon>
        )}
        <div
          className="flex items-center"
          style={{ width: isMobile ? 'auto' : collapsed ? 'auto' : 188 }}
        >
          <Brand />
        </div>
        <MenuSearch
          search={search}
          setSearch={setSearch}
          searchOpen={searchOpen}
          setSearchOpen={setSearchOpen}
          searchResults={searchResults}
        />
        <Group gap={4} wrap="nowrap">
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <Tooltip label="主题模式">
                <ActionIcon variant="subtle" color="gray" aria-label="切换主题模式">
                  {themeIcon}
                </ActionIcon>
              </Tooltip>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>主题模式</Menu.Label>
              <Menu.Item
                leftSection={<IconSun size={15} />}
                onClick={() => setColorScheme('light')}
                fw={colorScheme === 'light' ? 600 : undefined}
              >
                浅色
              </Menu.Item>
              <Menu.Item
                leftSection={<IconMoon size={15} />}
                onClick={() => setColorScheme('dark')}
                fw={colorScheme === 'dark' ? 600 : undefined}
              >
                深色
              </Menu.Item>
              <Menu.Item
                leftSection={<IconDeviceDesktop size={15} />}
                onClick={() => setColorScheme('auto')}
                fw={colorScheme === 'auto' ? 600 : undefined}
              >
                跟随系统
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
          <Menu position="bottom-end" withinPortal width={240}>
            <Menu.Target>
              <UnstyledButton
                aria-label="用户菜单"
                className="flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-[var(--mantine-color-default-hover)]"
              >
                <Avatar
                  color="initials"
                  radius="xl"
                  size={28}
                  name={me.user.name}
                  src={me.user.image ?? undefined}
                  alt={me.user.name}
                />
                <Box visibleFrom="sm" className="text-left leading-tight">
                  <Text size="xs" fw={600} lh={1.15}>
                    {me.user.name}
                  </Text>
                  <Text size="10px" c="dimmed" lh={1.15}>
                    {me.user.email}
                  </Text>
                </Box>
              </UnstyledButton>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>当前账号</Menu.Label>
              <Box px="sm" pb="xs">
                <Text size="sm" fw={600}>
                  {me.user.name}
                </Text>
                <Text size="xs" c="dimmed">
                  {me.user.email}
                </Text>
              </Box>
              <Divider />
              <Menu.Item leftSection={<IconLock size={15} />} onClick={() => setPasswordOpen(true)}>
                修改密码
              </Menu.Item>
              {can('permission:read') ? (
                <Menu.Item
                  leftSection={<IconUserCircle size={15} />}
                  onClick={() => void navigate('/permissions')}
                >
                  我的有效权限
                </Menu.Item>
              ) : null}
              <Menu.Item
                color="red"
                leftSection={<IconLogout size={15} />}
                onClick={() => void handleLogout()}
              >
                退出登录
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </header>

      {!isMobile ? (
        <aside
          className="fixed bottom-0 left-0 top-12 z-40 overflow-hidden border-r transition-[width] duration-200"
          style={{
            width: collapsed ? 'var(--ws-sidebar-collapsed)' : 'var(--ws-sidebar-width)',
            top: 'var(--ws-header-height)',
            background: 'var(--mantine-color-body)',
            borderColor: 'var(--ws-border)',
          }}
        >
          <SidebarContent sections={visibleSections} collapsed={collapsed} pathname={pathname} />
        </aside>
      ) : null}

      <main
        className="box-border h-full overflow-hidden"
        style={{
          paddingTop: 'var(--ws-header-height)',
          paddingLeft: isMobile
            ? 0
            : collapsed
              ? 'var(--ws-sidebar-collapsed)'
              : 'var(--ws-sidebar-width)',
          transition: 'padding-left 200ms ease',
        }}
      >
        <Outlet />
      </main>

      <Drawer
        opened={mobileOpen}
        onClose={closeMobile}
        position="left"
        size={260}
        padding={0}
        title={<Brand />}
        hiddenFrom="md"
      >
        <SidebarContent
          sections={visibleSections}
          collapsed={false}
          pathname={pathname}
          onNavigate={closeMobile}
        />
      </Drawer>
      <ChangePasswordModal opened={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  );
}
