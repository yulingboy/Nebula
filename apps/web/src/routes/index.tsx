import { Suspense, lazy } from 'react';
import { LoadingState } from '@/components/common/ui';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { HomePage } from '@/pages/home';
import { MeProvider } from '@/hooks/use-me';

import { RequirePermission } from '@/layouts/RequirePermission';
import { fallbackRoute, protectedRoutes, publicRoutes, type AppRouteConfig } from './config';
import { RouteErrorPage } from './RouteErrorPage';

const ProtectedLayout = lazy(() =>
  import('@/layouts/ProtectedLayout').then((module) => ({ default: module.ProtectedLayout })),
);
const fallback = <LoadingState label="正在加载页面…" />;

/** 用配置中的 permission 同时保护路由；菜单与路由共享这一份权限来源。 */
function routeElement(route: AppRouteConfig) {
  return (
    <Suspense fallback={fallback}>
      {route.permission ? (
        <RequirePermission permission={route.permission}>{route.element}</RequirePermission>
      ) : (
        route.element
      )}
    </Suspense>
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
      ...publicRoutes.map((route) => ({ path: route.path, element: routeElement(route) })),
      {
        element: (
          <Suspense fallback={fallback}>
            <ProtectedLayout />
          </Suspense>
        ),
        children: protectedRoutes.map((route) => ({
          path: route.path,
          element: routeElement(route),
        })),
      },
      { path: fallbackRoute.path, element: routeElement(fallbackRoute) },
    ],
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
