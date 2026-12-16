import { createBrowserRouter, RouterProvider } from 'react-router';
import { ProtectedLayout } from '@/components/layout/ProtectedLayout';
import { fallbackRoute, protectedRoutes, publicRoutes } from './config';

/** 路由对象完全由 routes/config.tsx 的同一份配置生成。 */
const router = createBrowserRouter([
  ...publicRoutes.map((route) => ({ path: route.path, element: route.element })),
  {
    element: <ProtectedLayout />,
    children: protectedRoutes.map((route) => ({ path: route.path, element: route.element })),
  },
  { path: fallbackRoute.path, element: fallbackRoute.element },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
