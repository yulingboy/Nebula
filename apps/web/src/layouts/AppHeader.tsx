import { lazy, Suspense, useEffect, useState } from 'react';
import {
  ActionIcon,
  Avatar,
  Box,
  Burger,
  Divider,
  Group,
  Menu,
  Text,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import {
  IconAppWindow,
  IconHome,
  IconLayoutDashboard,
  IconLock,
  IconLogout,
  IconPalette,
  IconPhoto,
  IconSearch,
} from '@tabler/icons-react';
import { useLocation, useNavigate } from 'react-router';

import { queryClient } from '@/app/query-client';
import { useCan, useMe } from '@/hooks/use-me';
import { resolveAvatarSrc } from '@/utils/avatar';
import type { CatalogApp } from '@/types';
import { Brand } from './Brand';
const AvatarPickerModal = lazy(() =>
  import('./AvatarPickerModal').then((m) => ({ default: m.AvatarPickerModal })),
);
const ChangePasswordModal = lazy(() =>
  import('./ChangePasswordModal').then((m) => ({ default: m.ChangePasswordModal })),
);
const QuickSearchModal = lazy(() =>
  import('./QuickSearchModal').then((m) => ({ default: m.QuickSearchModal })),
);
const ThemeSettingsDrawer = lazy(() =>
  import('./ThemeSettingsDrawer').then((m) => ({ default: m.ThemeSettingsDrawer })),
);

export function AppHeader({
  isMobile = false,
  onOpenMobile,
  onOpenApp,
  onOpenApps,
}: {
  isMobile?: boolean;
  onOpenMobile?: () => void;
  onOpenApp?: (app: CatalogApp) => void;
  onOpenApps?: () => void;
}) {
  const me = useMe();
  const can = useCan();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const inAdmin = pathname === '/admin' || pathname.startsWith('/admin/');

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleLogout = async () => {
    const { authClient } = await import('@/app/auth-client');
    await authClient.signOut();
    queryClient.clear();
    await navigate('/login', { replace: true });
  };

  return (
    <>
      <header className="ws-app-header fixed inset-x-0 top-0 z-50 flex items-center gap-3 border-b px-3">
        {isMobile ? (
          <Burger opened={false} size="sm" aria-label="打开导航" onClick={onOpenMobile} />
        ) : null}
        <div className="flex min-w-0 items-center">
          <Brand />
        </div>
        <div className="flex-1" />
        <Group gap={4} wrap="nowrap">
          <Tooltip.Group openDelay={300}>
            <Tooltip label="搜索 (⌘K)">
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label="搜索"
                onClick={() => setSearchOpen(true)}
              >
                <IconSearch size={18} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="主题设置">
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label="主题设置"
                onClick={() => setThemeOpen(true)}
              >
                <IconPalette size={18} />
              </ActionIcon>
            </Tooltip>
          </Tooltip.Group>
          <Menu position="bottom-end" withinPortal width={240}>
            <Menu.Target>
              <UnstyledButton
                aria-label="用户菜单"
                className="flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-[var(--mantine-color-default-hover)]"
              >
                <Avatar
                  color="initials"
                  radius="xl"
                  size={32}
                  name={me.user.name}
                  src={resolveAvatarSrc(me.user)}
                  alt={me.user.name}
                />
                <Box visibleFrom="sm" className="text-left leading-tight">
                  <Text size="xs" fw={600} lh={1.15} maw={160} truncate>
                    {me.user.name}
                  </Text>
                </Box>
              </UnstyledButton>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>当前账号</Menu.Label>
              <Box px="sm" pb="xs" className="[overflow-wrap:anywhere]">
                <Text size="sm" fw={600}>
                  {me.user.name}
                </Text>
                <Text size="xs" c="dimmed">
                  {me.user.email}
                </Text>
              </Box>
              <Divider />
              {can('app:list') ? (
                <Menu.Item
                  leftSection={<IconAppWindow size={15} />}
                  onClick={() => {
                    if (onOpenApps) onOpenApps();
                    else void navigate('/apps');
                  }}
                >
                  应用列表
                </Menu.Item>
              ) : null}
              {inAdmin ? (
                <Menu.Item leftSection={<IconHome size={15} />} onClick={() => void navigate('/')}>
                  返回首页
                </Menu.Item>
              ) : can('admin:access') ? (
                <Menu.Item
                  leftSection={<IconLayoutDashboard size={15} />}
                  onClick={() => void navigate('/admin')}
                >
                  进入后台
                </Menu.Item>
              ) : null}
              <Menu.Item leftSection={<IconLock size={15} />} onClick={() => setPasswordOpen(true)}>
                修改密码
              </Menu.Item>
              <Menu.Item leftSection={<IconPhoto size={15} />} onClick={() => setAvatarOpen(true)}>
                更换头像
              </Menu.Item>
              <Menu.Item leftSection={<IconPalette size={15} />} onClick={() => setThemeOpen(true)}>
                主题设置
              </Menu.Item>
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
      {passwordOpen && (
        <Suspense fallback={null}>
          <ChangePasswordModal opened={passwordOpen} onClose={() => setPasswordOpen(false)} />
        </Suspense>
      )}
      {avatarOpen && (
        <Suspense fallback={null}>
          <AvatarPickerModal opened={avatarOpen} onClose={() => setAvatarOpen(false)} />
        </Suspense>
      )}
      {searchOpen && (
        <Suspense fallback={null}>
          <QuickSearchModal
            opened={searchOpen}
            onClose={() => setSearchOpen(false)}
            onOpenApp={onOpenApp}
          />
        </Suspense>
      )}
      {themeOpen && (
        <Suspense fallback={null}>
          <ThemeSettingsDrawer opened={themeOpen} onClose={() => setThemeOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
