import { lazy } from 'react';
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
import { Navigate } from 'react-router';

const GroupsPage = lazy(() =>
  import('@/pages/access/groups').then((module) => ({ default: module.GroupsPage })),
);
const PermissionsPage = lazy(() =>
  import('@/pages/access/permissions').then((module) => ({ default: module.PermissionsPage })),
);
const SessionsPage = lazy(() =>
  import('@/pages/access/sessions').then((module) => ({ default: module.SessionsPage })),
);
const UsersPage = lazy(() =>
  import('@/pages/access/users').then((module) => ({ default: module.UsersPage })),
);
const LoginPage = lazy(() =>
  import('@/pages/auth/login').then((module) => ({ default: module.LoginPage })),
);
const SetupPage = lazy(() =>
  import('@/pages/auth/setup').then((module) => ({ default: module.SetupPage })),
);
const NotFoundPage = lazy(() =>
  import('@/pages/misc/not-found').then((module) => ({ default: module.NotFoundPage })),
);
const AuditLogsPage = lazy(() =>
  import('@/pages/system/audit-logs').then((module) => ({ default: module.AuditLogsPage })),
);
const JobsPage = lazy(() =>
  import('@/pages/system/jobs').then((module) => ({ default: module.JobsPage })),
);
const SettingsPage = lazy(() =>
  import('@/pages/system/settings').then((module) => ({ default: module.SettingsPage })),
);
const SystemLogsPage = lazy(() =>
  import('@/pages/system/system-logs').then((module) => ({ default: module.SystemLogsPage })),
);
const SystemStatusPage = lazy(() =>
  import('@/pages/system/system-status').then((module) => ({ default: module.SystemStatusPage })),
);
const AppsPage = lazy(() =>
  import('@/pages/workspace/apps').then((module) => ({ default: module.AppsPage })),
);
const DashboardPage = lazy(() =>
  import('@/pages/workspace/dashboard').then((module) => ({ default: module.DashboardPage })),
);
const IconsPage = lazy(() =>
  import('@/pages/workspace/icons').then((module) => ({ default: module.IconsPage })),
);
const HomeWidgetsPage = lazy(() =>
  import('@/pages/workspace/widgets').then((module) => ({ default: module.HomeWidgetsPage })),
);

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
