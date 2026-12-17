import { createBrowserRouter, RouterProvider } from 'react-router';
import { HomePage } from '@/pages/home';
import { MeProvider } from '@/hooks/use-me';
import { ProtectedLayout } from '@/layouts/ProtectedLayout';
import { RequirePermission } from '@/layouts/RequirePermission';
import { fallbackRoute, protectedRoutes, publicRoutes, type AppRouteConfig } from './config';
import { RouteErrorPage } from './RouteErrorPage';

/** 用配置中的 permission 同时保护路由；菜单与路由共享这一份权限来源。 */
function routeElement(route: AppRouteConfig) {
  return route.permission ? (
    <RequirePermission permission={route.permission}>{route.element}</RequirePermission>
  ) : (
    route.element
  );
}

/** 路由对象完全由 routes/config.tsx 的同一份配置生成。 */
const router = createBrowserRouter([
  {
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: (
          <MeProvider>
            <HomePage />
          </MeProvider>
        ),
        children: [{ index: true }, { path: 'apps' }, { path: 'apps/:slug/*' }],
      },
      ...publicRoutes.map((route) => ({ path: route.path, element: route.element })),
      {
        element: <ProtectedLayout />,
        children: protectedRoutes.map((route) => ({
          path: route.path,
          element: routeElement(route),
        })),
      },
      { path: fallbackRoute.path, element: fallbackRoute.element },
    ],
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
