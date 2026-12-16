import { useEffect, useMemo, useState, type ComponentType } from 'react';
import {
  ActionIcon,
  Avatar,
  Box,
  Burger,
  Divider,
  Drawer,
  Group,
  Menu,
  Modal,
  PasswordInput,
  Popover,
  ScrollArea,
  Stack,
  Button,
  Text,
  TextInput,
  Tooltip,
  UnstyledButton,
  useMantineColorScheme,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import {
  IconActivity,
  IconAppWindow,
  IconChevronLeft,
  IconChevronRight,
  IconClipboardList,
  IconClock,
  IconDeviceDesktop,
  IconHierarchy,
  IconKey,
  IconLayoutDashboard,
  IconLayoutGrid,
  IconLogs,
  IconLogout,
  IconLock,
  IconMoon,
  IconPhoto,
  IconPlug,
  IconSearch,
  IconSettings,
  IconSun,
  IconUserCircle,
  IconUsers,
} from '@tabler/icons-react';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import { authClient } from '@/lib/auth-client';
import { queryClient } from '@/lib/query-client';
import { initials } from '@/lib/format';
import { useCan, useMe } from '@/hooks/use-me';

type NavIcon = ComponentType<{ size?: number; stroke?: number; className?: string }>;

interface NavItem {
  label: string;
  to: string;
  icon: NavIcon;
  permission?: string;
}

interface NavSection {
  label: string;
  items: NavItem[];
}

function ChangePasswordModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const form = useForm({
    initialValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
    validate: {
      currentPassword: (value) => (value.length > 0 ? null : '请输入当前密码'),
      newPassword: (value) => (value.length >= 10 ? null : '新密码至少需要 10 个字符'),
      confirmPassword: (value, values) =>
        value === values.newPassword ? null : '两次输入的新密码不一致',
    },
  });
  const submit = form.onSubmit(async (values) => {
    setSaving(true);
    setError(null);
    try {
      const result = await authClient.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
        revokeOtherSessions: true,
      });
      if (result.error) {
        setError(result.error.message ?? '修改密码失败');
        return;
      }
      form.reset();
      notifications.show({
        title: '密码已修改',
        message: '其他设备上的会话已失效',
        color: 'green',
      });
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '修改密码失败');
    } finally {
      setSaving(false);
    }
  });
  return (
    <Modal opened={opened} onClose={onClose} title="修改密码" centered>
      <Text size="sm" c="dimmed" mb="md">
        默认密码 123456 仅用于初始登录，请尽快改成至少 10
        个字符的强密码。修改后其他设备会话会被撤销。
      </Text>
      <form onSubmit={submit}>
        <Stack gap="sm">
          {error ? (
            <Text size="sm" c="red">
              {error}
            </Text>
          ) : null}
          <PasswordInput
            label="当前密码"
            autoComplete="current-password"
            required
            {...form.getInputProps('currentPassword')}
          />
          <PasswordInput
            label="新密码"
            autoComplete="new-password"
            required
            {...form.getInputProps('newPassword')}
          />
          <PasswordInput
            label="确认新密码"
            autoComplete="new-password"
            required
            {...form.getInputProps('confirmPassword')}
          />
          <Group justify="flex-end" mt="xs">
            <Button variant="subtle" color="gray" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" loading={saving}>
              修改密码
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

const NAV_SECTIONS: NavSection[] = [
  {
    label: '工作空间',
    items: [
      { label: '仪表盘', to: '/dashboard', icon: IconLayoutDashboard },
      { label: '应用管理', to: '/apps', icon: IconAppWindow, permission: 'app:list' },
      { label: '组件管理', to: '/widgets', icon: IconLayoutGrid, permission: 'widget:use' },
      { label: '服务集成', to: '/integrations', icon: IconPlug, permission: 'integration:list' },
      { label: '图标管理', to: '/icons', icon: IconPhoto, permission: 'icon:read' },
    ],
  },
  {
    label: '访问控制',
    items: [
      { label: '用户管理', to: '/users', icon: IconUsers, permission: 'user:read' },
      { label: '群组管理', to: '/groups', icon: IconHierarchy, permission: 'group:read' },
      { label: '权限管理', to: '/permissions', icon: IconKey, permission: 'permission:read' },
      { label: '会话管理', to: '/sessions', icon: IconDeviceDesktop, permission: 'session:read' },
    ],
  },
  {
    label: '系统管理',
    items: [
      { label: '审计日志', to: '/audit-logs', icon: IconClipboardList, permission: 'audit:read' },
      { label: '系统日志', to: '/system-logs', icon: IconLogs, permission: 'log:read' },
      { label: '系统状态', to: '/system-status', icon: IconActivity, permission: 'system:read' },
      { label: '任务管理', to: '/jobs', icon: IconClock, permission: 'job:read' },
      { label: '系统设置', to: '/settings', icon: IconSettings, permission: 'settings:read' },
    ],
  },
];

function SidebarContent({
  collapsed,
  pathname,
  onNavigate,
}: {
  collapsed: boolean;
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <ScrollArea type="scroll" className="h-full" offsetScrollbars={false}>
      <div className="pb-4">
        {NAV_SECTIONS.map((section) => (
          <div key={section.label}>
            {collapsed ? (
              <Divider mx="md" my="sm" />
            ) : (
              <div className="ws-nav-section">{section.label}</div>
            )}
            <div className="px-2">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.to ||
                  (item.to === '/dashboard' && pathname.startsWith('/boards'));
                const link = (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="ws-nav-item"
                    data-active={active || undefined}
                    aria-current={active ? 'page' : undefined}
                    onClick={onNavigate}
                  >
                    <Icon size={18} stroke={1.75} className="ws-nav-icon" />
                    {!collapsed ? <span className="truncate">{item.label}</span> : null}
                  </Link>
                );
                return collapsed ? (
                  <Tooltip key={item.to} label={item.label} position="right" withArrow>
                    {link}
                  </Tooltip>
                ) : (
                  link
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}

function Brand() {
  return (
    <Link to="/dashboard" className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" width={28} height={28} className="rounded-md" />
      <Text fw={700} size="md" className="tracking-tight">
        Workspace
      </Text>
    </Link>
  );
}

export function AdminShell() {
  const me = useMe();
  const can = useCan();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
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

  const visibleSections = useMemo(
    () =>
      NAV_SECTIONS.map((section) => ({
        ...section,
        items: section.items.filter((item) => !item.permission || can(item.permission)),
      })).filter((section) => section.items.length > 0),
    [can],
  );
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
    await navigate({ to: '/login', replace: true });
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
    <div className="min-h-screen">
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
        <div className="flex flex-1 justify-center">
          <Popover
            opened={searchOpen && searchResults.length > 0}
            onChange={setSearchOpen}
            position="bottom"
            width={330}
            withinPortal
          >
            <Popover.Target>
              <TextInput
                value={search}
                onChange={(event) => {
                  setSearch(event.currentTarget.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => window.setTimeout(() => setSearchOpen(false), 120)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && searchResults[0]) {
                    setSearch('');
                    setSearchOpen(false);
                    void navigate({ to: searchResults[0].to });
                  }
                  if (event.key === 'Escape') setSearchOpen(false);
                }}
                leftSection={<IconSearch size={15} />}
                placeholder="搜索菜单…"
                aria-label="搜索菜单"
                size="xs"
                className="w-full max-w-[280px]"
                visibleFrom="sm"
              />
            </Popover.Target>
            <Popover.Dropdown p={4}>
              {searchResults.map((item) => {
                const Icon = item.icon;
                return (
                  <UnstyledButton
                    key={item.to}
                    className="flex w-full items-center gap-2 rounded px-2 py-2 text-sm hover:bg-[var(--mantine-color-default-hover)]"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      setSearch('');
                      setSearchOpen(false);
                      void navigate({ to: item.to });
                    }}
                  >
                    <Icon size={16} />
                    <span className="flex-1 text-left">{item.label}</span>
                    <Text size="xs" c="dimmed">
                      {item.section}
                    </Text>
                  </UnstyledButton>
                );
              })}
            </Popover.Dropdown>
          </Popover>
        </div>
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
                <Avatar color="brand" radius="xl" size={28}>
                  {initials(me.user.name)}
                </Avatar>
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
                  onClick={() => void navigate({ to: '/permissions' })}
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
          <SidebarContent collapsed={collapsed} pathname={pathname} />
        </aside>
      ) : null}

      <main
        className="min-h-screen"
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
        <SidebarContent collapsed={false} pathname={pathname} onNavigate={closeMobile} />
      </Drawer>
      <ChangePasswordModal opened={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  );
}
