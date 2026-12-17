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
  IconSettings,
  IconUsers,
} from '@tabler/icons-react';
import { GroupsPage } from '@/pages/access/groups';
import { PermissionsPage } from '@/pages/access/permissions';
import { SessionsPage } from '@/pages/access/sessions';
import { UsersPage } from '@/pages/access/users';
import { LoginPage } from '@/pages/auth/login';
import { SetupPage } from '@/pages/auth/setup';
import { AppsDirectoryPage } from '@/pages/apps';
import { HomePage } from '@/pages/home';
import { NotFoundPage } from '@/pages/misc/not-found';
import { AuditLogsPage } from '@/pages/system/audit-logs';
import { JobsPage } from '@/pages/system/jobs';
import { SettingsPage } from '@/pages/system/settings';
import { SystemLogsPage } from '@/pages/system/system-logs';
import { SystemStatusPage } from '@/pages/system/system-status';
import { AppsPage } from '@/pages/workspace/apps';
import { DashboardPage } from '@/pages/workspace/dashboard';
import { IconsPage } from '@/pages/workspace/icons';
import { HomeWidgetsPage } from '@/pages/workspace/widgets';
import { MeProvider } from '@/hooks/use-me';
import { RequirePermission } from '@/layouts/RequirePermission';
import { Navigate } from 'react-router';

export type NavIcon = ComponentType<{ size?: number; stroke?: number; className?: string }>;

export interface NavItem {
  label: string;
  to: string;
  icon: NavIcon;
  permission?: string;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

interface MenuDefinition {
  label: string;
  icon: NavIcon;
}

/** 一条记录同时定义路由与菜单项；routes 中没有 menu 的条目只注册路由。 */
export interface AppRouteConfig {
  path: string;
  element: ReactNode;
  permission?: string;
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
        path: '/admin',
        element: <DashboardPage />,
        permission: 'admin:access',
        menu: { label: '仪表盘', icon: IconLayoutDashboard },
      },
      {
        path: '/admin/apps',
        element: <AppsPage />,
        permission: 'app:list',
        menu: { label: '应用管理', icon: IconAppWindow },
      },
      {
        path: '/admin/icons',
        element: <IconsPage />,
        permission: 'icon:read',
        menu: { label: '图标管理', icon: IconPhoto },
      },
      {
        path: '/admin/widgets',
        element: <HomeWidgetsPage />,
        permission: 'settings:update',
        menu: { label: '小组件', icon: IconLayoutGrid },
      },
    ],
  },
  {
    label: '访问控制',
    routes: [
      {
        path: '/admin/users',
        element: <UsersPage />,
        permission: 'user:read',
        menu: { label: '用户管理', icon: IconUsers },
      },
      {
        path: '/admin/groups',
        element: <GroupsPage />,
        permission: 'group:read',
        menu: { label: '群组管理', icon: IconHierarchy },
      },
      {
        path: '/admin/permissions',
        element: <PermissionsPage />,
        permission: 'permission:read',
        menu: { label: '权限管理', icon: IconKey },
      },
      {
        path: '/admin/sessions',
        element: <SessionsPage />,
        permission: 'session:read',
        menu: { label: '会话管理', icon: IconDeviceDesktop },
      },
    ],
  },
  {
    label: '系统管理',
    routes: [
      {
        path: '/admin/audit-logs',
        element: <AuditLogsPage />,
        permission: 'audit:read',
        menu: { label: '审计日志', icon: IconClipboardList },
      },
      {
        path: '/admin/system-logs',
        element: <SystemLogsPage />,
        permission: 'log:read',
        menu: { label: '系统日志', icon: IconLogs },
      },
      {
        path: '/admin/system-status',
        element: <SystemStatusPage />,
        permission: 'system:read',
        menu: { label: '系统状态', icon: IconActivity },
      },
      {
        path: '/admin/jobs',
        element: <JobsPage />,
        permission: 'job:read',
        menu: { label: '任务管理', icon: IconClock },
      },
      {
        path: '/admin/settings',
        element: <SettingsPage />,
        permission: 'settings:read',
        menu: { label: '系统设置', icon: IconSettings },
      },
    ],
  },
];

export const homeRoutes: AppRouteConfig[] = [
  {
    path: '/',
    element: (
      <MeProvider>
        <HomePage />
      </MeProvider>
    ),
  },
  {
    path: '/apps',
    element: (
      <MeProvider>
        <RequirePermission permission="app:list">
          <AppsDirectoryPage />
        </RequirePermission>
      </MeProvider>
    ),
  },
];

export const publicRoutes: AppRouteConfig[] = [
  { path: '/login', element: <LoginPage /> },
  { path: '/setup', element: <SetupPage /> },
];

export const fallbackRoute: AppRouteConfig = {
  path: '*',
  element: <NotFoundPage />,
};

const legacyAdminRoutes: AppRouteConfig[] = [
  { path: '/dashboard', element: <Navigate to="/admin" replace /> },
  { path: '/icons', element: <Navigate to="/admin/icons" replace /> },
  { path: '/users', element: <Navigate to="/admin/users" replace /> },
  { path: '/groups', element: <Navigate to="/admin/groups" replace /> },
  { path: '/permissions', element: <Navigate to="/admin/permissions" replace /> },
  { path: '/sessions', element: <Navigate to="/admin/sessions" replace /> },
  { path: '/audit-logs', element: <Navigate to="/admin/audit-logs" replace /> },
  { path: '/system-logs', element: <Navigate to="/admin/system-logs" replace /> },
  { path: '/system-status', element: <Navigate to="/admin/system-status" replace /> },
  { path: '/jobs', element: <Navigate to="/admin/jobs" replace /> },
  { path: '/settings', element: <Navigate to="/admin/settings" replace /> },
];

export const protectedRoutes = [
  ...appRouteSections.flatMap((section) => section.routes),
  ...legacyAdminRoutes,
];

/** 菜单由同一条路由配置生成，to 不再单独维护。 */
export const menuSections: NavSection[] = appRouteSections.map((section) => ({
  label: section.label,
  items: section.routes.flatMap((route) =>
    route.menu ? [{ ...route.menu, to: route.path, permission: route.permission }] : [],
  ),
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
  return pathname === item.to;
}
