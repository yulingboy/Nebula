import type { ComponentType, ReactNode } from 'react';
import {
  IconActivity,
  IconAppWindow,
  IconClipboardList,
  IconClock,
  IconDeviceDesktop,
  IconHierarchy,
  IconKey,
  IconLayoutDashboard,
  IconLayoutGrid,
  IconLogs,
  IconPhoto,
  IconPlug,
  IconSettings,
  IconUsers,
} from '@tabler/icons-react';
import { GroupsPage } from '@/pages/access/groups';
import { PermissionsPage } from '@/pages/access/permissions';
import { SessionsPage } from '@/pages/access/sessions';
import { UsersPage } from '@/pages/access/users';
import { LoginPage } from '@/pages/auth/login';
import { SetupPage } from '@/pages/auth/setup';
import { HomeRedirect } from '@/pages/misc/home';
import { NotFoundPage } from '@/pages/misc/not-found';
import { AuditLogsPage } from '@/pages/system/audit-logs';
import { JobsPage } from '@/pages/system/jobs';
import { SettingsPage } from '@/pages/system/settings';
import { SystemLogsPage } from '@/pages/system/system-logs';
import { SystemStatusPage } from '@/pages/system/system-status';
import { AppsPage } from '@/pages/workspace/apps';
import { BoardEditorPage } from '@/pages/workspace/boards/detail';
import { DashboardPage } from '@/pages/workspace/dashboard';
import { IconsPage } from '@/pages/workspace/icons';
import { IntegrationsPage } from '@/pages/workspace/integrations';
import { WidgetsPage } from '@/pages/workspace/widgets';

export type NavIcon = ComponentType<{ size?: number; stroke?: number; className?: string }>;

export interface NavItem {
  label: string;
  to: string;
  icon: NavIcon;
  permission?: string;
  /** 详情页等非菜单路径需要保持对应菜单项高亮的路径前缀。 */
  activePrefixes?: string[];
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

interface MenuDefinition {
  label: string;
  icon: NavIcon;
  permission?: string;
  activePrefixes?: string[];
}

/** 一条记录同时定义路由与菜单项；routes 中没有 menu 的条目只注册路由。 */
export interface AppRouteConfig {
  path: string;
  element: ReactNode;
  menu?: MenuDefinition;
}

interface AppRouteSection {
  label: string;
  routes: AppRouteConfig[];
}

export const appRouteSections: AppRouteSection[] = [
  {
    label: '工作空间',
    routes: [
      {
        path: '/dashboard',
        element: <DashboardPage />,
        menu: {
          label: '仪表盘',
          icon: IconLayoutDashboard,
          activePrefixes: ['/boards'],
        },
      },
      {
        path: '/apps',
        element: <AppsPage />,
        menu: { label: '应用管理', icon: IconAppWindow, permission: 'app:list' },
      },
      {
        path: '/widgets',
        element: <WidgetsPage />,
        menu: { label: '组件管理', icon: IconLayoutGrid, permission: 'widget:use' },
      },
      {
        path: '/integrations',
        element: <IntegrationsPage />,
        menu: { label: '服务集成', icon: IconPlug, permission: 'integration:list' },
      },
      {
        path: '/icons',
        element: <IconsPage />,
        menu: { label: '图标管理', icon: IconPhoto, permission: 'icon:read' },
      },
    ],
  },
  {
    label: '访问控制',
    routes: [
      {
        path: '/users',
        element: <UsersPage />,
        menu: { label: '用户管理', icon: IconUsers, permission: 'user:read' },
      },
      {
        path: '/groups',
        element: <GroupsPage />,
        menu: { label: '群组管理', icon: IconHierarchy, permission: 'group:read' },
      },
      {
        path: '/permissions',
        element: <PermissionsPage />,
        menu: { label: '权限管理', icon: IconKey, permission: 'permission:read' },
      },
      {
        path: '/sessions',
        element: <SessionsPage />,
        menu: { label: '会话管理', icon: IconDeviceDesktop, permission: 'session:read' },
      },
    ],
  },
  {
    label: '系统管理',
    routes: [
      {
        path: '/audit-logs',
        element: <AuditLogsPage />,
        menu: { label: '审计日志', icon: IconClipboardList, permission: 'audit:read' },
      },
      {
        path: '/system-logs',
        element: <SystemLogsPage />,
        menu: { label: '系统日志', icon: IconLogs, permission: 'log:read' },
      },
      {
        path: '/system-status',
        element: <SystemStatusPage />,
        menu: { label: '系统状态', icon: IconActivity, permission: 'system:read' },
      },
      {
        path: '/jobs',
        element: <JobsPage />,
        menu: { label: '任务管理', icon: IconClock, permission: 'job:read' },
      },
      {
        path: '/settings',
        element: <SettingsPage />,
        menu: { label: '系统设置', icon: IconSettings, permission: 'settings:read' },
      },
    ],
  },
];

/** 不进入侧栏菜单的登录后页面（例如看板详情）。 */
export const standaloneProtectedRoutes: AppRouteConfig[] = [
  { path: '/boards/:boardId', element: <BoardEditorPage /> },
];

export const publicRoutes: AppRouteConfig[] = [
  { path: '/', element: <HomeRedirect /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/setup', element: <SetupPage /> },
];

export const fallbackRoute: AppRouteConfig = {
  path: '*',
  element: <NotFoundPage />,
};

export const protectedRoutes = [
  ...appRouteSections.flatMap((section) => section.routes),
  ...standaloneProtectedRoutes,
];

/** 菜单由同一条路由配置生成，to 不再单独维护。 */
export const menuSections: NavSection[] = appRouteSections.map((section) => ({
  label: section.label,
  items: section.routes.flatMap((route) => (route.menu ? [{ ...route.menu, to: route.path }] : [])),
}));

export function getVisibleMenuSections(can: (permission: string) => boolean): NavSection[] {
  return menuSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => !item.permission || can(item.permission)),
    }))
    .filter((section) => section.items.length > 0);
}

export function isNavItemActive(item: NavItem, pathname: string): boolean {
  return (
    pathname === item.to ||
    (item.activePrefixes?.some((prefix) => pathname.startsWith(prefix)) ?? false)
  );
}
