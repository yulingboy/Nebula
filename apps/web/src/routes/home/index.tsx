import { Navigate } from 'react-router';

/** 站内根路径统一进入登录页；已登录用户由登录页结合 Session 转到仪表盘。 */
export function HomeRedirect() {
  return <Navigate to="/login" replace />;
}
