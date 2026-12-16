import { BrowserRouter, Route, Routes } from 'react-router';
import { ProtectedLayout } from '@/components/layout/ProtectedLayout';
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

/**
 * 所有业务路由都位于 ProtectedLayout 之下；登录/初始化页面公开。
 * 这里只放路由配置；页面实现位于 pages/<域>/<页面>/index.tsx。
 */
export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/setup" element={<SetupPage />} />

        <Route element={<ProtectedLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/apps" element={<AppsPage />} />
          <Route path="/widgets" element={<WidgetsPage />} />
          <Route path="/integrations" element={<IntegrationsPage />} />
          <Route path="/icons" element={<IconsPage />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/groups" element={<GroupsPage />} />
          <Route path="/permissions" element={<PermissionsPage />} />
          <Route path="/sessions" element={<SessionsPage />} />
          <Route path="/audit-logs" element={<AuditLogsPage />} />
          <Route path="/system-logs" element={<SystemLogsPage />} />
          <Route path="/system-status" element={<SystemStatusPage />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/boards/:boardId" element={<BoardEditorPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
