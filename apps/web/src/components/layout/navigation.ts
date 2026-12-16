import type { ComponentType } from 'react';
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

export type NavIcon = ComponentType<{ size?: number; stroke?: number; className?: string }>;

export interface NavItem {
  label: string;
  to: string;
  icon: NavIcon;
  permission?: string;
}

interface NavSection {
  label: string;
  items: NavItem[];
}
export const NAV_SECTIONS: NavSection[] = [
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
