import { Button, Center, Loader, Paper, Stack, Text } from '@mantine/core';
import {
  Link,
  Navigate,
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
  useRouterState,
} from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { AdminShell } from '@/components/layout/AdminShell';
import { MeProvider } from '@/hooks/use-me';
import { api } from '@/lib/api-client';
import { authClient } from '@/lib/auth-client';
import type { SetupStatusDto } from '@/lib/types';
import { AcceptInvitePage } from '@/routes/auth/AcceptInvitePage';
import { LoginPage } from '@/routes/auth/LoginPage';
import { SetupPage } from '@/routes/auth/SetupPage';
import { AppsPage } from '@/routes/AppsPage';
import { AuditLogsPage } from '@/routes/AuditLogsPage';
import { BoardEditorPage } from '@/routes/BoardEditorPage';
import { DashboardPage } from '@/routes/DashboardPage';
import { GroupsPage } from '@/routes/GroupsPage';
import { IconsPage } from '@/routes/IconsPage';
import { IntegrationsPage } from '@/routes/IntegrationsPage';
import { JobsPage } from '@/routes/JobsPage';
import { PermissionsPage } from '@/routes/PermissionsPage';
import { SessionsPage } from '@/routes/SessionsPage';
import { SettingsPage } from '@/routes/SettingsPage';
import { SystemLogsPage } from '@/routes/SystemLogsPage';
import { SystemStatusPage } from '@/routes/SystemStatusPage';
import { UsersPage } from '@/routes/UsersPage';
import { WidgetsPage } from '@/routes/WidgetsPage';

function RootOutlet() {
  return <Outlet />;
}

function NotFoundPage() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  return (
    <Center mih="100vh" p="md">
      <Paper p="xl" maw={460}>
        <Stack align="center">
          <Text fw={700} size="48px" lh={1}>
            404
          </Text>
          <Text fw={600}>页面不存在</Text>
          <Text c="dimmed" size="sm" ta="center">
            找不到地址{' '}
            <Text span ff="monospace">
              {pathname}
            </Text>
            。它可能已被移动，或链接输入有误。
          </Text>
          <Link to="/dashboard">
            <Button>返回仪表盘</Button>
          </Link>
        </Stack>
      </Paper>
    </Center>
  );
}

function ProtectedLayout() {
  return (
    <MeProvider>
      <AdminShell />
    </MeProvider>
  );
}

/**
 * 根路径不使用受保护的布局，避免全新安装时先请求 /users/me 再 401。
 * 初始化状态与 Better Auth session 都是公开可查询的，据此决定落地页。
 */
function IndexRedirect() {
  const setupQuery = useQuery({
    queryKey: ['setup-status'],
    queryFn: () => api.get<SetupStatusDto>('/setup/status'),
    staleTime: 0,
  });
  const session = authClient.useSession();
  if (setupQuery.isPending || (setupQuery.data?.initialized && session.isPending)) {
    return (
      <Center mih="100vh">
        <Loader size="sm" />
      </Center>
    );
  }
  if (setupQuery.data && !setupQuery.data.initialized) {
    return <Navigate to="/setup" replace />;
  }
  return <Navigate to={session.data?.user ? '/dashboard' : '/login'} replace />;
}

const rootRoute = createRootRoute({
  component: RootOutlet,
  notFoundComponent: NotFoundPage,
});

const setupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/setup',
  component: SetupPage,
});
const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: LoginPage,
});
const inviteRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/invite/$token',
  component: AcceptInvitePage,
});

const appLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'app',
  component: ProtectedLayout,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: IndexRedirect,
});
const dashboardRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/dashboard',
  component: DashboardPage,
});
const boardRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/boards/$boardId',
  component: BoardEditorPage,
});
const appsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/apps',
  component: AppsPage,
});
const widgetsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/widgets',
  component: WidgetsPage,
});
const integrationsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/integrations',
  component: IntegrationsPage,
});
const iconsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/icons',
  component: IconsPage,
});
const usersRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/users',
  component: UsersPage,
});
const groupsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/groups',
  component: GroupsPage,
});
const permissionsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/permissions',
  component: PermissionsPage,
});
const sessionsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/sessions',
  component: SessionsPage,
});
const auditLogsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/audit-logs',
  component: AuditLogsPage,
});
const systemLogsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/system-logs',
  component: SystemLogsPage,
});
const systemStatusRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/system-status',
  component: SystemStatusPage,
});
const jobsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/jobs',
  component: JobsPage,
});
const settingsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: '/settings',
  component: SettingsPage,
});

const routeTree = rootRoute.addChildren([
  setupRoute,
  loginRoute,
  inviteRoute,
  indexRoute,
  appLayoutRoute.addChildren([
    dashboardRoute,
    boardRoute,
    appsRoute,
    widgetsRoute,
    integrationsRoute,
    iconsRoute,
    usersRoute,
    groupsRoute,
    permissionsRoute,
    sessionsRoute,
    auditLogsRoute,
    systemLogsRoute,
    systemStatusRoute,
    jobsRoute,
    settingsRoute,
  ]),
]);

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  scrollRestoration: true,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
