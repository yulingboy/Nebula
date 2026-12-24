import { useUserActions } from './use-user-actions';
import { useListQuery } from '@/hooks/use-list-query';
import { keys } from '@/app/query-keys';
import { useState } from 'react';
import {
  ActionIcon,
  Avatar,
  Badge,
  Button,
  Group,
  Menu,
  SegmentedControl,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import {
  IconDots,
  IconPencil,
  IconSearch,
  IconTrash,
  IconUserCheck,
  IconUserOff,
  IconUserPlus,
} from '@tabler/icons-react';
import {
  PagePagination,
  PageToolbar,
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  TableRegion,
} from '@/components/common/ui';
import { useCan, useMe } from '@/hooks/use-me';
import { listUsers } from '@/api';
import { formatDateTime } from '@/utils/format';
import { resolveAvatarSrc } from '@/utils/avatar';
import type { UserItem } from '@/types';
import { UserFormModal } from './UserFormModal';

export function UsersPage() {
  const me = useMe();
  const can = useCan();
  const {
    query: usersQuery,
    page,
    setPage,
    searchInput,
    setSearchInput,
    filters: { status },
    changeFilters,
  } = useListQuery({
    key: keys.users,
    initialFilters: { status: 'all' },
    load: ({ page, search, filters }, signal) =>
      listUsers(
        {
          page,
          search: search || undefined,
          pageSize: 10,
          status: filters.status === 'all' ? undefined : filters.status,
        },
        signal,
      ),
  });
  const [editingUser, setEditingUser] = useState<UserItem | null | undefined>(undefined);

  const { toggleDisabled, deleteUser } = useUserActions();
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
      <PageToolbar>
        <TextInput
          aria-label="搜索姓名或邮箱"
          placeholder="搜索姓名或邮箱"
          leftSection={<IconSearch size={16} />}
          value={searchInput}
          onChange={(event) => setSearchInput(event.currentTarget.value)}
          w={{ base: '100%', sm: 280 }}
        />
        <SegmentedControl
          aria-label="用户状态"
          value={status}
          onChange={(value) => changeFilters({ status: value })}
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
      </PageToolbar>

      {usersQuery.isPending ? (
        <LoadingState label="正在加载用户…" />
      ) : usersQuery.isError ? (
        <ErrorState error={usersQuery.error} onRetry={() => void usersQuery.refetch()} />
      ) : users.length === 0 ? (
        <EmptyState title="没有符合条件的用户" description="尝试修改搜索或状态筛选条件。" />
      ) : (
        <>
          <TableRegion page={page}>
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
                            src={resolveAvatarSrc(user)}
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
                                onClick={() => toggleDisabled(user)}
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
            <PagePagination
              total={usersQuery.data.pagination.totalPages}
              value={page}
              onChange={setPage}
            />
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
