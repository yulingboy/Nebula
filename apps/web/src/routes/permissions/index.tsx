import { useState } from 'react';
import {
  Alert,
  Badge,
  Group,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Tabs,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { IconCheck, IconKey, IconMinus } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  ScrollRegion,
} from '@/components/ui';
import { useCan } from '@/hooks/use-me';
import { api } from '@/lib/api-client';
import type {
  AppItem,
  GroupDetail,
  GroupsResponse,
  Paginated,
  PermissionDefinitionDto,
  UserItem,
} from '@/lib/types';

function groupDefinitions(
  items: PermissionDefinitionDto[],
): Array<[string, PermissionDefinitionDto[]]> {
  const groups = new Map<string, PermissionDefinitionDto[]>();
  for (const item of items) {
    const list = groups.get(item.group) ?? [];
    list.push(item);
    groups.set(item.group, list);
  }
  return [...groups.entries()];
}

function PermissionList({
  items,
  active,
}: {
  items: PermissionDefinitionDto[];
  active: Set<string>;
}) {
  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="sm">
      {items.map((item) => {
        const granted = active.has(item.id);
        return (
          <Paper
            key={item.id}
            p="sm"
            style={{ opacity: granted ? 1 : 0.58, borderStyle: granted ? 'solid' : 'dashed' }}
          >
            <Group gap="xs" wrap="nowrap" align="flex-start">
              <ThemeIcon
                size={22}
                radius="xl"
                variant="light"
                color={granted ? 'green' : 'gray'}
                mt={1}
              >
                {granted ? <IconCheck size={13} /> : <IconMinus size={13} />}
              </ThemeIcon>
              <div className="min-w-0">
                <Text size="sm" fw={600}>
                  {item.name}
                  <Text span ff="monospace" size="xs" c="dimmed" ml={8} fw={400}>
                    {item.id}
                  </Text>
                </Text>
                <Text size="xs" c="dimmed">
                  {item.description}
                </Text>
              </div>
            </Group>
          </Paper>
        );
      })}
    </SimpleGrid>
  );
}

export function PermissionsPage() {
  const can = useCan();
  const [tab, setTab] = useState<string | null>('overview');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const definitionsQuery = useQuery({
    queryKey: ['permissions'],
    queryFn: () => api.get<{ items: PermissionDefinitionDto[]; groups: string[] }>('/permissions'),
  });
  const groupsQuery = useQuery({
    queryKey: ['groups'],
    queryFn: () => api.get<GroupsResponse>('/groups'),
    enabled: can('group:read'),
  });
  const usersQuery = useQuery({
    queryKey: ['users', 'permission-diagnostic'],
    queryFn: () => api.get<Paginated<UserItem>>('/users', { page: 1, pageSize: 100 }),
    enabled: can('user:read'),
  });
  const effectiveQuery = useQuery({
    queryKey: ['user-permissions', selectedUserId],
    queryFn: () =>
      api.get<{
        user: { id: string; name: string; email: string; disabledAt: string | null };
        permissions: string[];
        groups: Array<{ id: string; name: string; color?: string | null }>;
      }>(`/users/${selectedUserId}/permissions`),
    enabled: Boolean(selectedUserId) && tab === 'effective',
  });
  const appsQuery = useQuery({
    queryKey: ['apps', 'permission-acl'],
    queryFn: () => api.get<Paginated<AppItem>>('/apps', { page: 1, pageSize: 100 }),
    enabled: tab === 'resources' && can('app:list'),
  });

  const items = definitionsQuery.data?.items ?? [];
  const groups = groupDefinitions(items);
  const active = new Set(definitionsQuery.data?.items.map((item) => item.id));
  const users = usersQuery.data?.items ?? [];

  return (
    <PageContainer size="wide">
      <PageHeader
        title="权限管理"
        description="只读权限目录、群组矩阵与用户有效权限诊断。实际授权在群组管理和资源（应用/看板）详情中完成，不在本页直接修改。"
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
                <Paper p={0}>
                  <div className="ws-table-region overflow-auto">
                    <Table miw={760} fz="xs" striped>
                      <Table.Thead>
                        <Table.Tr>
                          <Table.Th style={{ minWidth: 230 }}>权限</Table.Th>
                          {groupsQuery.data.items.map((group: GroupDetail) => (
                            <Table.Th key={group.id} style={{ textAlign: 'center', minWidth: 112 }}>
                              <Text size="xs" fw={600} ta="center">
                                {group.name}
                              </Text>
                              <Text size="10px" c="dimmed" ta="center">
                                {group.members.length} 人
                              </Text>
                            </Table.Th>
                          ))}
                        </Table.Tr>
                      </Table.Thead>
                      <Table.Tbody>
                        {items.map((permission) => (
                          <Table.Tr key={permission.id}>
                            <Table.Td>
                              <Text size="xs" fw={500}>
                                {permission.name}
                              </Text>
                              <Text size="10px" c="dimmed" ff="monospace">
                                {permission.id}
                              </Text>
                            </Table.Td>
                            {groupsQuery.data.items.map((group: GroupDetail) => {
                              const granted = group.permissions.includes(permission.id);
                              return (
                                <Table.Td key={group.id} style={{ textAlign: 'center' }}>
                                  {granted ? (
                                    <ThemeIcon
                                      size={20}
                                      radius="xl"
                                      variant="light"
                                      color="green"
                                      mx="auto"
                                    >
                                      <IconCheck size={13} />
                                    </ThemeIcon>
                                  ) : (
                                    <Text c="dimmed">—</Text>
                                  )}
                                </Table.Td>
                              );
                            })}
                          </Table.Tr>
                        ))}
                      </Table.Tbody>
                    </Table>
                  </div>
                </Paper>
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
                                  size="xs"
                                  variant="light"
                                  color={group.color ?? 'gray'}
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
                      的管理员可绕过 ACL。 看板授权在对应看板的「共享」中查看和编辑。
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
                              variant="light"
                              color={grant.group.color ?? 'gray'}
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
