import { MeProvider } from '@/hooks/use-me';
import { AdminShell } from './AdminShell';

/** 业务路由共用的认证壳：读取当前用户后渲染三段式后台布局。 */
export function ProtectedLayout() {
  return (
    <MeProvider>
      <AdminShell />
    </MeProvider>
  );
}
