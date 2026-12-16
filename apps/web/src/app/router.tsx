import { BrowserRouter, Route, Routes } from 'react-router';
import { ProtectedLayout } from '@/components/layout/ProtectedLayout';
import { AppsPage } from '@/routes/apps';
import { AuditLogsPage } from '@/routes/audit-logs';
import { BoardEditorPage } from '@/routes/boards/detail';
import { DashboardPage } from '@/routes/dashboard';
import { GroupsPage } from '@/routes/groups';
import { HomeRedirect } from '@/routes/home';
import { IconsPage } from '@/routes/icons';
import { IntegrationsPage } from '@/routes/integrations';
import { JobsPage } from '@/routes/jobs';
import { LoginPage } from '@/routes/login';
import { NotFoundPage } from '@/routes/not-found';
import { PermissionsPage } from '@/routes/permissions';
import { SessionsPage } from '@/routes/sessions';
import { SettingsPage } from '@/routes/settings';
import { SetupPage } from '@/routes/setup';
import { SystemLogsPage } from '@/routes/system-logs';
import { SystemStatusPage } from '@/routes/system-status';
import { UsersPage } from '@/routes/users';
import { WidgetsPage } from '@/routes/widgets';

/**
 * 所有业务路由都位于 ProtectedLayout 之下；登录/初始化页面公开。
 * 路由表显式列出，页面文件按“一个路由一个目录，入口 index.tsx”组织。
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
