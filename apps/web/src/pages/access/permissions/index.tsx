import { useState } from 'react';
import { Alert, Badge, Group, Paper, Select, Stack, Tabs, Text, Title } from '@mantine/core';
import { IconKey } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  ScrollRegion,
} from '@/components/common/ui';
import { PermissionMatrix } from './PermissionMatrix';
import { AppPermissionPointsTab } from './AppPermissionPointsTab';
import { groupDefinitions, PermissionList } from './permission-helpers';
import { useCan } from '@/hooks/use-me';
import { getUserPermissions, listApps, listGroups, listPermissions, listUsers } from '@/api';

export function PermissionsPage() {
  const can = useCan();
  const [tab, setTab] = useState<string | null>('app-permissions');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const definitionsQuery = useQuery({
    queryKey: ['permissions'],
    queryFn: listPermissions,
  });
  const groupsQuery = useQuery({
    queryKey: ['groups'],
    queryFn: listGroups,
    enabled: can('group:read'),
  });
  const usersQuery = useQuery({
    queryKey: ['users', 'permission-diagnostic'],
    queryFn: () => listUsers({ page: 1, pageSize: 100 }),
    enabled: can('user:read'),
  });
  const effectiveQuery = useQuery({
    queryKey: ['user-permissions', selectedUserId],
    queryFn: () => getUserPermissions(selectedUserId ?? ''),
    enabled: Boolean(selectedUserId) && tab === 'effective',
  });
  const appsQuery = useQuery({
    queryKey: ['apps', 'permission-acl'],
    queryFn: () => listApps({ page: 1, pageSize: 100 }),
    enabled: (tab === 'resources' || tab === 'app-permissions') && can('app:list'),
  });

  const items = definitionsQuery.data?.items ?? [];
  const groups = groupDefinitions(items);
  const active = new Set(definitionsQuery.data?.items.map((item) => item.id));
  const users = usersQuery.data?.items ?? [];

  return (
    <PageContainer size="wide">
      <PageHeader
        title="权限管理"
        description="左侧选择应用，右侧管理该应用的模块与权限点。框架是内置应用，不可删除；系统权限只读，应用权限点可维护。"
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
              <Tabs.Tab value="overview">权限总览（{items.length}）</Tabs.Tab>
              <Tabs.Tab value="matrix">群组权限矩阵</Tabs.Tab>
              <Tabs.Tab value="effective">用户有效权限</Tabs.Tab>
              <Tabs.Tab value="resources">资源授权查询</Tabs.Tab>
            </Tabs.List>
          </Tabs>

          <ScrollRegion className="pr-1 pt-4">
            {tab === 'overview' ? (
              <Stack gap="lg">
                {groups.map(([groupName, list]) => (
                  <section key={groupName}>
                    <Group gap="xs" mb="sm">
                      <Title order={3}>{groupName}</Title>
                      <Badge size="xs" variant="light" color="gray">
                        {list.length} 项
                      </Badge>
                    </Group>
                    <PermissionList items={list} active={active} />
                  </section>
                ))}
              </Stack>
            ) : null}

            {tab === 'app-permissions' ? (
              !can('app:list') ? (
                <Alert color="orange" variant="light">
                  查看应用功能权限需要 app:list 权限。
                </Alert>
              ) : appsQuery.isPending ? (
                <LoadingState label="正在加载应用功能权限…" />
              ) : appsQuery.isError ? (
                <ErrorState error={appsQuery.error} onRetry={() => void appsQuery.refetch()} />
              ) : (
                <AppPermissionPointsTab items={items} apps={appsQuery.data.items} />
              )
            ) : null}

            {tab === 'matrix' ? (
              !can('group:read') ? (
                <Alert color="orange" variant="light">
                  查看群组权限矩阵需要 group:read 权限。
                </Alert>
              ) : groupsQuery.isPending ? (
                <LoadingState label="正在加载群组矩阵…" />
              ) : groupsQuery.isError ? (
                <ErrorState error={groupsQuery.error} onRetry={() => void groupsQuery.refetch()} />
              ) : (
                <PermissionMatrix groups={groupsQuery.data.items} permissions={items} />
              )
            ) : null}

            {tab === 'effective' ? (
              !can('user:read') ? (
                <Alert color="orange" variant="light">
                  查询指定用户的有效权限需要 user:read 权限。
                </Alert>
              ) : (
                <Stack gap="lg">
                  <Select
                    label="选择用户"
                    placeholder="搜索并选择要诊断的用户"
                    data={users.map((user) => ({
                      value: user.id,
                      label: `${user.name} · ${user.email}`,
                    }))}
                    value={selectedUserId}
                    onChange={setSelectedUserId}
                    searchable
                    maw={440}
                    disabled={usersQuery.isPending}
                  />
                  {!selectedUserId ? (
                    <EmptyState
                      icon={<IconKey size={22} />}
                      title="选择一位用户查看有效权限"
                      description="有效权限是其所有群组允许权限的并集。诊断只读，不会修改授权。"
                    />
                  ) : effectiveQuery.isPending ? (
                    <LoadingState label="正在计算有效权限…" />
                  ) : effectiveQuery.isError ? (
                    <ErrorState
                      error={effectiveQuery.error}
                      onRetry={() => void effectiveQuery.refetch()}
                    />
                  ) : (
                    <>
                      <Paper p="md">
                        <Group justify="space-between" wrap="wrap">
                          <div>
                            <Text fw={600}>{effectiveQuery.data.user.name}</Text>
                            <Text size="xs" c="dimmed">
                              {effectiveQuery.data.user.email}
                            </Text>
                          </div>
                          <Group gap={4}>
                            {effectiveQuery.data.groups.length === 0 ? (
                              <Text size="xs" c="dimmed">
                                未加入任何群组
                              </Text>
                            ) : (
                              effectiveQuery.data.groups.map((group) => (
                                <Badge
                                  key={group.id}
                                  size="sm"
                                  variant="dot"
                                  color={group.color ?? 'gray'}
                                  tt="none"
                                >
                                  {group.name}
                                </Badge>
                              ))
                            )}
                          </Group>
                        </Group>
                      </Paper>
                      {groups.map(([groupName, list]) => (
                        <section key={groupName}>
                          <Title order={3} mb="sm">
                            {groupName}
                          </Title>
                          <PermissionList
                            items={list}
                            active={new Set(effectiveQuery.data.permissions)}
                          />
                        </section>
                      ))}
                    </>
                  )}
                </Stack>
              )
            ) : null}

            {tab === 'resources' ? (
              !can('app:list') ? (
                <Alert color="orange" variant="light">
                  查看资源授权需要 app:list 权限。
                </Alert>
              ) : appsQuery.isPending ? (
                <LoadingState label="正在加载资源授权…" />
              ) : appsQuery.isError ? (
                <ErrorState error={appsQuery.error} onRetry={() => void appsQuery.refetch()} />
              ) : appsQuery.data.items.length === 0 ? (
                <EmptyState
                  title="没有可诊断的应用资源"
                  description="创建应用并设置群组授权后会显示在这里。"
                />
              ) : (
                <Stack gap="md">
                  <Alert color="gray" variant="light">
                    <Text size="xs">
                      这里展示你有权访问的应用及其群组 ACL；所有者和拥有 app:manage-all
                      的管理员可绕过 ACL。
                    </Text>
                  </Alert>
                  {appsQuery.data.items.map((app) => (
                    <Paper key={app.id} p="md">
                      <Group justify="space-between" mb="xs">
                        <Text fw={600}>{app.name}</Text>
                        <Text size="xs" c="dimmed">
                          {app.access.length} 条群组授权
                        </Text>
                      </Group>
                      {app.access.length === 0 ? (
                        <Text size="xs" c="dimmed">
                          未设置群组授权（仅所有者与全局管理员可见）。
                        </Text>
                      ) : (
                        <Group gap="xs">
                          {app.access.map((grant) => (
                            <Badge
                              key={grant.groupId}
                              variant="dot"
                              color={grant.group.color ?? 'gray'}
                              tt="none"
                            >
                              {grant.group.name} · {grant.level}
                            </Badge>
                          ))}
                        </Group>
                      )}
                    </Paper>
                  ))}
                </Stack>
              )
            ) : null}
          </ScrollRegion>
        </>
      )}
    </PageContainer>
  );
}
