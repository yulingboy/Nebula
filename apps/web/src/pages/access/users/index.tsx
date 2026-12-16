import { useState } from 'react';
import {
  ActionIcon,
  Avatar,
  Badge,
  Button,
  Center,
  Group,
  Menu,
  Pagination,
  SegmentedControl,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import {
  IconDots,
  IconPencil,
  IconSearch,
  IconTrash,
  IconUserCheck,
  IconUserOff,
  IconUserPlus,
} from '@tabler/icons-react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  TableRegion,
} from '@/components/common/ui';
import { useCan, useMe } from '@/hooks/use-me';
import { getErrorMessage } from '@workspace/api-client';
import { deleteUser as deleteUserRequest, listUsers, updateUser as updateUserRequest } from '@/api';
import { formatDateTime } from '@/lib/format';
import type { UserItem } from '@/lib/types';
import { UserFormModal } from './UserFormModal';

export function UsersPage() {
  const me = useMe();
  const can = useCan();
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [search] = useDebouncedValue(searchInput, 300);
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [editingUser, setEditingUser] = useState<UserItem | null | undefined>(undefined);

  const usersQuery = useQuery({
    queryKey: ['users', { page, search, status }],
    queryFn: () =>
      listUsers({
        page,
        pageSize: 10,
        search: search || undefined,
        status: status === 'all' ? undefined : status,
      }),
    placeholderData: keepPreviousData,
  });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['users'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };
  const updateUser = useMutation({
    mutationFn: ({ id, disabled }: { id: string; disabled: boolean }) =>
      updateUserRequest(id, { disabled }),
    onSuccess: async (_data, variables) => {
      await refresh();
      notifications.show({
        title: variables.disabled ? '用户已禁用' : '用户已启用',
        message: variables.disabled ? '其全部会话已撤销' : '现在可以重新登录',
        color: 'green',
      });
    },
    onError: (error) =>
      notifications.show({ title: '操作失败', message: getErrorMessage(error), color: 'red' }),
  });

  const deleteUser = (user: UserItem) => {
    modals.openConfirmModal({
      title: '删除用户',
      centered: true,
      children: (
        <Text size="sm">
          确定删除用户「{user.name}
          」吗？账号与会话将不可恢复地移除；仍拥有应用的用户会被拒绝删除。
        </Text>
      ),
      labels: { confirm: '删除用户', cancel: '取消' },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await deleteUserRequest(user.id);
          await refresh();
          notifications.show({
            title: '用户已删除',
            message: '用户账号已从系统移除',
            color: 'green',
          });
        } catch (error) {
          notifications.show({ title: '删除失败', message: getErrorMessage(error), color: 'red' });
        }
      },
    });
  };

  const users = usersQuery.data?.items ?? [];

  return (
    <PageContainer size="wide">
      <PageHeader
        title="用户管理"
        description="管理用户账号与登录状态。系统不设置角色，实际访问权限由群组及其资源 ACL 决定。"
        actions={
          can('user:manage') ? (
            <Button leftSection={<IconUserPlus size={16} />} onClick={() => setEditingUser(null)}>
              新建用户
            </Button>
          ) : undefined
        }
      />
      <Group mb="md" gap="sm" wrap="wrap" className="shrink-0">
        <TextInput
          placeholder="搜索姓名或邮箱"
          leftSection={<IconSearch size={16} />}
          value={searchInput}
          onChange={(event) => {
            setSearchInput(event.currentTarget.value);
            setPage(1);
          }}
          w={{ base: '100%', sm: 280 }}
        />
        <SegmentedControl
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
          data={[
            { label: '全部用户', value: 'all' },
            { label: '启用', value: 'active' },
            { label: '已禁用', value: 'disabled' },
          ]}
        />
        <div className="flex-1" />
        {usersQuery.data ? (
          <Text size="xs" c="dimmed">
            共 {usersQuery.data.pagination.total} 位用户
          </Text>
        ) : null}
      </Group>

      {usersQuery.isPending ? (
        <LoadingState label="正在加载用户…" />
      ) : usersQuery.isError ? (
        <ErrorState error={usersQuery.error} onRetry={() => void usersQuery.refetch()} />
      ) : users.length === 0 ? (
        <EmptyState title="没有符合条件的用户" description="尝试修改搜索或状态筛选条件。" />
      ) : (
        <>
          <TableRegion>
            <Table miw={780} fz="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>用户</Table.Th>
                  <Table.Th>所属群组</Table.Th>
                  <Table.Th>状态</Table.Th>
                  <Table.Th>创建时间</Table.Th>
                  <Table.Th>资源</Table.Th>
                  <Table.Th />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {users.map((user) => {
                  const isSelf = user.id === me.user.id;
                  const disabled = Boolean(user.disabledAt);
                  return (
                    <Table.Tr key={user.id}>
                      <Table.Td>
                        <Group gap="sm" wrap="nowrap">
                          <Avatar
                            size={34}
                            radius="xl"
                            color="initials"
                            name={user.name}
                            src={user.image ?? undefined}
                            alt={user.name}
                          />
                          <div className="min-w-0">
                            <Text size="sm" fw={500}>
                              {user.name}
                              {isSelf ? (
                                <Text span size="xs" c="dimmed">
                                  {' '}
                                  (你)
                                </Text>
                              ) : null}
                            </Text>
                            <Text size="xs" c="dimmed">
                              {user.email}
                            </Text>
                          </div>
                        </Group>
                      </Table.Td>
                      <Table.Td>
                        <Group gap={4}>
                          {user.groups.length === 0 ? (
                            <Text size="xs" c="dimmed">
                              未加入群组
                            </Text>
                          ) : (
                            user.groups.map((group) => (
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
                      </Table.Td>
                      <Table.Td>
                        <Badge size="sm" color={disabled ? 'red' : 'green'} variant="dot">
                          {disabled ? '已禁用' : '启用中'}
                        </Badge>
                      </Table.Td>
                      <Table.Td>
                        <Text size="xs">{formatDateTime(user.createdAt)}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="xs" c="dimmed">
                          {user.counts.apps} 应用 · {user.counts.sessions} 会话
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        {can('user:manage') ? (
                          <Menu position="bottom-end" withinPortal>
                            <Menu.Target>
                              <ActionIcon
                                variant="subtle"
                                color="gray"
                                aria-label={`${user.name} 的更多操作`}
                              >
                                <IconDots size={17} />
                              </ActionIcon>
                            </Menu.Target>
                            <Menu.Dropdown>
                              <Menu.Item
                                leftSection={<IconPencil size={15} />}
                                onClick={() => setEditingUser(user)}
                              >
                                编辑资料
                              </Menu.Item>
                              <Menu.Divider />
                              <Menu.Item
                                disabled={isSelf}
                                leftSection={
                                  disabled ? <IconUserCheck size={15} /> : <IconUserOff size={15} />
                                }
                                onClick={() => {
                                  if (!disabled) {
                                    modals.openConfirmModal({
                                      title: '禁用用户',
                                      centered: true,
                                      children: (
                                        <Text size="sm">
                                          禁用「{user.name}
                                          」会立即撤销其全部会话，并阻止后续登录。确认继续吗？
                                        </Text>
                                      ),
                                      labels: { confirm: '禁用并撤销会话', cancel: '取消' },
                                      confirmProps: { color: 'red' },
                                      onConfirm: () =>
                                        updateUser.mutate({ id: user.id, disabled: true }),
                                    });
                                  } else {
                                    updateUser.mutate({ id: user.id, disabled: false });
                                  }
                                }}
                              >
                                {disabled ? '启用用户' : '禁用用户'}
                              </Menu.Item>
                              <Menu.Item
                                color="red"
                                disabled={isSelf}
                                leftSection={<IconTrash size={15} />}
                                onClick={() => deleteUser(user)}
                              >
                                删除用户
                              </Menu.Item>
                            </Menu.Dropdown>
                          </Menu>
                        ) : null}
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </TableRegion>
          {usersQuery.data && usersQuery.data.pagination.totalPages > 1 ? (
            <Center mt="sm" className="shrink-0">
              <Pagination
                total={usersQuery.data.pagination.totalPages}
                value={page}
                onChange={setPage}
                size="sm"
              />
            </Center>
          ) : null}
        </>
      )}
      {editingUser !== undefined ? (
        <UserFormModal
          editing={editingUser}
          onClose={() => setEditingUser(undefined)}
          onSaved={() => setEditingUser(undefined)}
        />
      ) : null}
    </PageContainer>
  );
}
