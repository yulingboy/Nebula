import { useState } from 'react';
import { Alert, Tabs } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import {
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  ScrollRegion,
} from '@/components/common/ui';
import { listApps, listGroups, listPermissions } from '@/api';
import { useCan } from '@/hooks/use-me';
import { AppPermissionPointsTab } from './AppPermissionPointsTab';
import { PermissionMatrix } from './PermissionMatrix';

export function PermissionsPage() {
  const can = useCan();
  const [tab, setTab] = useState<string | null>('app-permissions');
  const definitionsQuery = useQuery({
    queryKey: ['permissions'],
    queryFn: listPermissions,
  });
  const groupsQuery = useQuery({
    queryKey: ['groups'],
    queryFn: listGroups,
    enabled: tab === 'matrix' && can('group:read'),
  });
  const appsQuery = useQuery({
    queryKey: ['apps', 'permission-acl'],
    queryFn: () => listApps({ page: 1, pageSize: 100 }),
    enabled: tab === 'app-permissions' && can('app:list'),
  });

  const items = definitionsQuery.data?.items ?? [];

  return (
    <PageContainer size="wide">
      <PageHeader
        title="权限管理"
        description="左侧选择应用维护其功能权限点；群组授权在群组管理中完成，权限矩阵可快速查看总览。框架是内置应用，不可删除。"
      />
      {definitionsQuery.isPending ? (
        <LoadingState label="正在加载权限目录…" />
      ) : definitionsQuery.isError ? (
        <ErrorState
          error={definitionsQuery.error}
          onRetry={() => void definitionsQuery.refetch()}
        />
      ) : (
        <>
          <Tabs value={tab} onChange={setTab} className="shrink-0">
            <Tabs.List>
              <Tabs.Tab value="app-permissions">权限点管理</Tabs.Tab>
              <Tabs.Tab value="matrix">群组权限矩阵</Tabs.Tab>
            </Tabs.List>
          </Tabs>

          {tab === 'app-permissions' ? (
            <div className="min-h-0 flex-1 overflow-hidden pt-4">
              {!can('app:list') ? (
                <Alert color="orange" variant="light">
                  查看应用功能权限需要 app:list 权限。
                </Alert>
              ) : appsQuery.isPending ? (
                <LoadingState label="正在加载应用功能权限…" />
              ) : appsQuery.isError ? (
                <ErrorState error={appsQuery.error} onRetry={() => void appsQuery.refetch()} />
              ) : (
                <AppPermissionPointsTab items={items} apps={appsQuery.data.items} />
              )}
            </div>
          ) : null}

          {tab === 'matrix' ? (
            <ScrollRegion className="pr-1 pt-4">
              {!can('group:read') ? (
                <Alert color="orange" variant="light">
                  查看群组权限矩阵需要 group:read 权限。
                </Alert>
              ) : groupsQuery.isPending ? (
                <LoadingState label="正在加载群组矩阵…" />
              ) : groupsQuery.isError ? (
                <ErrorState error={groupsQuery.error} onRetry={() => void groupsQuery.refetch()} />
              ) : (
                <PermissionMatrix groups={groupsQuery.data.items} permissions={items} />
              )}
            </ScrollRegion>
          ) : null}
        </>
      )}
    </PageContainer>
  );
}
