import { useEffect, useState } from 'react';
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
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';
import { listApps } from '@/api';
import { authClient } from '@/app/auth-client';
import { queryClient } from '@/app/query-client';
import { useCan, useMe } from '@/hooks/use-me';
import { resolveAvatarSrc } from '@/utils/avatar';
import { safeExternalUrl } from '@/utils/format';
import type { AppItem } from '@/types';
import { Brand } from './Brand';
import { AvatarPickerModal } from './AvatarPickerModal';
import { ChangePasswordModal } from './ChangePasswordModal';
import { QuickSearchModal } from './QuickSearchModal';
import { ThemeSettingsModal } from './ThemeSettingsModal';

export function AppHeader({
  isMobile = false,
  onOpenMobile,
  onOpenApp,
}: {
  isMobile?: boolean;
  onOpenMobile?: () => void;
  onOpenApp?: (app: AppItem) => void;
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
  const appsQuery = useQuery({
    queryKey: ['quick-search-apps'],
    queryFn: () => listApps({ page: 1, pageSize: 100 }),
    enabled: can('app:list'),
    staleTime: 30_000,
  });
  const apps = appsQuery.data?.items ?? [];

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
    await authClient.signOut();
    queryClient.clear();
    await navigate('/login', { replace: true });
  };

  return (
    <>
      <header
        className="fixed inset-x-0 top-0 z-50 flex items-center gap-3 border-b px-3"
        style={{
          height: 'var(--ws-header-height)',
          background: 'var(--mantine-color-body)',
          borderColor: 'var(--ws-border)',
        }}
      >
        {isMobile ? (
          <Burger opened={false} size="sm" aria-label="打开导航" onClick={onOpenMobile} />
        ) : null}
        <div className="flex items-center">
          <Brand />
        </div>
        <div className="flex-1" />
        <Group gap={4} wrap="nowrap">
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
                  <Text size="xs" fw={600} lh={1.15}>
                    {me.user.name}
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
              {can('app:list') ? (
                <>
                  <Menu.Label>我的应用</Menu.Label>
                  {appsQuery.isPending ? (
                    <Text size="xs" c="dimmed" px="sm" pb="xs">
                      正在加载…
                    </Text>
                  ) : apps.length === 0 ? (
                    <Text size="xs" c="dimmed" px="sm" pb="xs">
                      暂无可用应用
                    </Text>
                  ) : (
                    <div className="max-h-56 overflow-y-auto">
                      {apps.map((app) => (
                        <Menu.Item
                          key={app.id}
                          leftSection={<IconAppWindow size={15} />}
                          onClick={() => {
                            if (onOpenApp) onOpenApp(app);
                            else {
                              const href = safeExternalUrl(app.url);
                              if (href) window.open(href, '_blank', 'noopener,noreferrer');
                            }
                          }}
                        >
                          {app.name}
                        </Menu.Item>
                      ))}
                    </div>
                  )}
                  <Divider />
                </>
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
      <ChangePasswordModal opened={passwordOpen} onClose={() => setPasswordOpen(false)} />
      <AvatarPickerModal opened={avatarOpen} onClose={() => setAvatarOpen(false)} />
      <QuickSearchModal
        opened={searchOpen}
        onClose={() => setSearchOpen(false)}
        onOpenApp={onOpenApp}
      />
      <ThemeSettingsModal opened={themeOpen} onClose={() => setThemeOpen(false)} />
    </>
  );
}
