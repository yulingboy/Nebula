import { keys } from '@/app/query-keys';
import { Alert } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { ErrorState, LoadingState, PageContainer, PageHeader } from '@/components/common/ui';
import { appCatalog } from '@/api/workspace/app-catalog';
import { listPermissions } from '@/api';
import { useCan } from '@/hooks/use-me';
import { AppPermissionPointsTab } from './AppPermissionPointsTab';

export function PermissionsPage() {
  const can = useCan();
  const definitionsQuery = useQuery({
    queryKey: keys.permissions,
    queryFn: listPermissions,
  });
  const appsQuery = useQuery({
    ...appCatalog,
    enabled: can('app:list'),
  });

  return (
    <PageContainer size="wide">
      <PageHeader
        title="权限管理"
        description="左侧选择应用维护其功能权限点；群组授权在群组管理中完成。框架是内置应用，不可删除。"
      />
      {definitionsQuery.isPending ? (
        <LoadingState label="正在加载权限目录…" />
      ) : definitionsQuery.isError ? (
        <ErrorState
          error={definitionsQuery.error}
          onRetry={() => void definitionsQuery.refetch()}
        />
      ) : !can('app:list') ? (
        <Alert color="orange" variant="light">
          查看应用功能权限需要 app:list 权限。
        </Alert>
      ) : appsQuery.isPending ? (
        <LoadingState label="正在加载应用功能权限…" />
      ) : appsQuery.isError ? (
        <ErrorState error={appsQuery.error} onRetry={() => void appsQuery.refetch()} />
      ) : (
        <div className="min-h-0 flex-1 overflow-hidden">
          <AppPermissionPointsTab items={definitionsQuery.data.items} apps={appsQuery.data.items} />
        </div>
      )}
    </PageContainer>
  );
}
