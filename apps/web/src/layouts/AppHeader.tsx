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
  useMantineColorScheme,
} from '@mantine/core';
import {
  IconChevronLeft,
  IconChevronRight,
  IconDeviceDesktop,
  IconHome,
  IconLayoutDashboard,
  IconLock,
  IconLogout,
  IconMoon,
  IconPhoto,
  IconSearch,
  IconSun,
  IconUserCircle,
} from '@tabler/icons-react';
import { useLocation, useNavigate } from 'react-router';
import { authClient } from '@/app/auth-client';
import { queryClient } from '@/app/query-client';
import { useCan, useMe } from '@/hooks/use-me';
import { resolveAvatarSrc } from '@/utils/avatar';
import { Brand } from './Brand';
import { AvatarPickerModal } from './AvatarPickerModal';
import { ChangePasswordModal } from './ChangePasswordModal';
import { QuickSearchModal } from './QuickSearchModal';

export function AppHeader({
  isMobile = false,
  collapsed = false,
  showSidebarToggle = false,
  onToggleSidebar,
  onOpenMobile,
}: {
  isMobile?: boolean;
  collapsed?: boolean;
  showSidebarToggle?: boolean;
  onToggleSidebar?: () => void;
  onOpenMobile?: () => void;
}) {
  const me = useMe();
  const can = useCan();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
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
    <>
      <header
        className="fixed inset-x-0 top-0 z-50 flex items-center gap-3 border-b px-3"
        style={{
          height: 'var(--ws-header-height)',
          background: 'var(--mantine-color-body)',
          borderColor: 'var(--ws-border)',
        }}
      >
        {showSidebarToggle ? (
          isMobile ? (
            <Burger opened={false} size="sm" aria-label="打开导航" onClick={onOpenMobile} />
          ) : (
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label={collapsed ? '展开侧边栏' : '折叠侧边栏'}
              onClick={onToggleSidebar}
            >
              {collapsed ? <IconChevronRight size={17} /> : <IconChevronLeft size={17} />}
            </ActionIcon>
          )
        ) : null}
        <div
          className="flex items-center"
          style={{ width: isMobile || !showSidebarToggle ? 'auto' : collapsed ? 'auto' : 188 }}
        >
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
                  size={32}
                  name={me.user.name}
                  src={resolveAvatarSrc(me.user)}
                  alt={me.user.name}
                />
                <Box visibleFrom="sm" className="text-left leading-tight">
                  <Text size="xs" fw={600} lh={1.15}>
                    {me.user.name}
                  </Text>
                  <Text size="xs" c="dimmed" lh={1.15}>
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
              {inAdmin ? (
                <Menu.Item leftSection={<IconHome size={15} />} onClick={() => void navigate('/')}>
                  返回首页
                </Menu.Item>
              ) : (
                <Menu.Item
                  leftSection={<IconLayoutDashboard size={15} />}
                  onClick={() => void navigate('/admin')}
                >
                  进入后台
                </Menu.Item>
              )}
              <Menu.Item leftSection={<IconLock size={15} />} onClick={() => setPasswordOpen(true)}>
                修改密码
              </Menu.Item>
              <Menu.Item leftSection={<IconPhoto size={15} />} onClick={() => setAvatarOpen(true)}>
                更换头像
              </Menu.Item>
              {can('permission:read') ? (
                <Menu.Item
                  leftSection={<IconUserCircle size={15} />}
                  onClick={() => void navigate('/admin/permissions')}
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
      <ChangePasswordModal opened={passwordOpen} onClose={() => setPasswordOpen(false)} />
      <AvatarPickerModal opened={avatarOpen} onClose={() => setAvatarOpen(false)} />
      <QuickSearchModal opened={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
