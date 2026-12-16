import { useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Avatar,
  Badge,
  Button,
  Center,
  Group,
  Menu,
  Modal,
  MultiSelect,
  NumberInput,
  Pagination,
  Paper,
  ScrollArea,
  SegmentedControl,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useDebouncedValue } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import {
  IconCopy,
  IconDots,
  IconLink,
  IconMailPlus,
  IconSearch,
  IconTrash,
  IconUserCheck,
  IconUserOff,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  SectionTitle,
} from '@/components/ui';
import { useCan, useMe } from '@/hooks/use-me';
import { api, getErrorMessage } from '@/lib/api-client';
import { formatDateTime, formatRelative, initials } from '@/lib/format';
import type {
  GroupSummary,
  InvitationItem,
  InviteCreatedResponse,
  Paginated,
  UserItem,
} from '@/lib/types';

interface InvitationsResponse extends Paginated<InvitationItem> {}

export function UsersPage() {
  const me = useMe();
  const can = useCan();
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [search] = useDebouncedValue(searchInput, 300);
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteResult, setInviteResult] = useState<InviteCreatedResponse | null>(null);
  useEffect(() => setPage(1), [search, status]);

  const usersQuery = useQuery({
    queryKey: ['users', { page, search, status }],
    queryFn: () =>
      api.get<Paginated<UserItem>>('/users', {
        page,
        pageSize: 10,
        search: search || undefined,
        status: status === 'all' ? undefined : status,
      }),
  });
  const invitationsQuery = useQuery({
    queryKey: ['invitations'],
    queryFn: () => api.get<InvitationsResponse>('/invitations', { page: 1, pageSize: 20 }),
    enabled: can('user:read'),
  });
  const groupsQuery = useQuery({
    queryKey: ['group-options'],
    queryFn: () => api.get<{ items: GroupSummary[] }>('/groups/options'),
  });
  const groupNames = useMemo(
    () => new Map((groupsQuery.data?.items ?? []).map((group) => [group.id, group.name])),
    [groupsQuery.data],
  );

  const inviteForm = useForm({
    initialValues: { email: '', name: '', expiresInHours: 48 as number, groupIds: [] as string[] },
    validate: {
      email: (value) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? null : '请输入有效邮箱'),
      expiresInHours: (value) => (value >= 1 && value <= 168 ? null : '有效期需在 1–168 小时之间'),
    },
  });
  const inviteMutation = useMutation({
    mutationFn: (values: typeof inviteForm.values) =>
      api.post<InviteCreatedResponse>('/invitations', {
        email: values.email.trim().toLowerCase(),
        name: values.name.trim() || undefined,
        expiresInHours: values.expiresInHours,
        groupIds: values.groupIds.length > 0 ? values.groupIds : undefined,
      }),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ['invitations'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setInviteOpen(false);
      setInviteResult(result);
      inviteForm.reset();
    },
    onError: (error) =>
      notifications.show({ title: '邀请创建失败', message: getErrorMessage(error), color: 'red' }),
  });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['users'] });
    await queryClient.invalidateQueries({ queryKey: ['invitations'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };
  const updateUser = useMutation({
    mutationFn: ({ id, disabled }: { id: string; disabled: boolean }) =>
      api.patch(`/users/${id}`, { disabled }),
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
          」吗？账号与会话将不可恢复地移除；仍拥有应用或看板的用户会被拒绝删除。
        </Text>
      ),
      labels: { confirm: '删除用户', cancel: '取消' },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await api.delete(`/users/${user.id}`);
          await refresh();
          notifications.show({ title: '用户已删除', message: '操作已完成', color: 'green' });
        } catch (error) {
          notifications.show({ title: '删除失败', message: getErrorMessage(error), color: 'red' });
        }
      },
    });
  };
  const revokeInvitation = async (invitation: InvitationItem) => {
    try {
      await api.delete(`/invitations/${invitation.id}`);
      await refresh();
      notifications.show({ title: '邀请已撤销', message: '操作已完成', color: 'green' });
    } catch (error) {
      notifications.show({ title: '撤销失败', message: getErrorMessage(error), color: 'red' });
    }
  };

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      notifications.show({ title: '邀请链接已复制', message: '操作已完成', color: 'green' });
    } catch {
      notifications.show({
        title: '无法访问剪贴板',
        message: '请手动选择并复制链接',
        color: 'orange',
      });
    }
  };

  const users = usersQuery.data?.items ?? [];
  const invitations = invitationsQuery.data?.items ?? [];
  const pendingInvites = invitations.filter(
    (invitation) => !invitation.usedAt && new Date(invitation.expiresAt).getTime() > Date.now(),
  ).length;

  return (
    <PageContainer size="wide">
      <PageHeader
        title="用户管理"
        description="管理用户账号与邀请。系统不设置角色，实际访问权限由群组及其资源 ACL 决定。"
        actions={
          can('user:invite') ? (
            <Button leftSection={<IconMailPlus size={16} />} onClick={() => setInviteOpen(true)}>
              邀请用户
            </Button>
          ) : undefined
        }
      />
      <Group mb="md" gap="sm" wrap="wrap">
        <TextInput
          placeholder="搜索姓名或邮箱"
          leftSection={<IconSearch size={16} />}
          value={searchInput}
          onChange={(event) => setSearchInput(event.currentTarget.value)}
          w={{ base: '100%', sm: 280 }}
        />
        <SegmentedControl
          value={status}
          onChange={setStatus}
          data={[
            { label: '全部用户', value: 'all' },
            { label: '启用', value: 'active' },
            { label: '已禁用', value: 'disabled' },
          ]}
        />
        <div className="flex-1" />
        {usersQuery.data ? (
          <Text size="xs" c="dimmed">
            共 {usersQuery.data.pagination.total} 位用户 · {pendingInvites} 个待接受邀请
          </Text>
        ) : null}
      </Group>
      {usersQuery.isPending ? (
        <LoadingState label="正在加载用户…" />
      ) : usersQuery.isError ? (
        <ErrorState error={usersQuery.error} onRetry={() => void usersQuery.refetch()} />
      ) : users.length === 0 ? (
        <EmptyState title="没有符合条件的用户" description="尝试修改搜索条件或邀请新成员。" />
      ) : (
        <Paper>
          <ScrollArea type="auto">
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
                          <Avatar size={34} radius="xl" color="gray">
                            {initials(user.name)}
                          </Avatar>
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
                                size="xs"
                                variant="light"
                                color={group.color ?? 'gray'}
                              >
                                {group.name}
                              </Badge>
                            ))
                          )}
                        </Group>
                      </Table.Td>
                      <Table.Td>
                        <Badge size="xs" color={disabled ? 'red' : 'green'} variant="light">
                          {disabled ? '已禁用' : '启用中'}
                        </Badge>
                      </Table.Td>
                      <Table.Td>
                        <Text size="xs">{formatDateTime(user.createdAt)}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="xs" c="dimmed">
                          {user.counts.apps} 应用 · {user.counts.boards} 看板 ·{' '}
                          {user.counts.sessions} 会话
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
          </ScrollArea>
        </Paper>
      )}
      {usersQuery.data && usersQuery.data.pagination.totalPages > 1 ? (
        <Center mt="md">
          <Pagination
            total={usersQuery.data.pagination.totalPages}
            value={page}
            onChange={setPage}
            size="sm"
          />
        </Center>
      ) : null}

      <SectionTitle
        title="邀请记录"
        extra={
          <Text size="xs" c="dimmed">
            最近 20 条
          </Text>
        }
      />
      {invitationsQuery.isPending ? (
        <LoadingState label="正在加载邀请…" />
      ) : invitationsQuery.isError ? (
        <ErrorState
          error={invitationsQuery.error}
          onRetry={() => void invitationsQuery.refetch()}
        />
      ) : invitations.length === 0 ? (
        <EmptyState
          icon={<IconLink size={22} />}
          title="还没有邀请记录"
          description="邀请链接具有有效期、只能使用一次，并绑定邮箱。"
        />
      ) : (
        <Paper>
          <ScrollArea type="auto">
            <Table miw={760} fz="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>邮箱</Table.Th>
                  <Table.Th>初始群组</Table.Th>
                  <Table.Th>状态</Table.Th>
                  <Table.Th>有效期</Table.Th>
                  <Table.Th>邀请人</Table.Th>
                  <Table.Th />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {invitations.map((invitation) => {
                  const expired = new Date(invitation.expiresAt).getTime() <= Date.now();
                  const used = Boolean(invitation.usedAt);
                  return (
                    <Table.Tr key={invitation.id}>
                      <Table.Td>
                        <Text size="sm">{invitation.email}</Text>
                        {invitation.name ? (
                          <Text size="xs" c="dimmed">
                            {invitation.name}
                          </Text>
                        ) : null}
                      </Table.Td>
                      <Table.Td>
                        <Text size="xs">
                          {invitation.groupIds.map((id) => groupNames.get(id) ?? id).join('、') ||
                            '默认 Members'}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Badge
                          size="xs"
                          variant="light"
                          color={used ? 'green' : expired ? 'gray' : 'blue'}
                        >
                          {used ? '已使用' : expired ? '已过期' : '待接受'}
                        </Badge>
                      </Table.Td>
                      <Table.Td>
                        <Text size="xs" title={formatDateTime(invitation.expiresAt)}>
                          {formatRelative(invitation.expiresAt)}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="xs" c="dimmed">
                          {invitation.createdBy.name}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        {!used && !expired && can('user:invite') ? (
                          <Button
                            size="xs"
                            variant="subtle"
                            color="red"
                            onClick={() => void revokeInvitation(invitation)}
                          >
                            撤销
                          </Button>
                        ) : null}
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </ScrollArea>
        </Paper>
      )}

      <Modal
        opened={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="邀请用户"
        centered
        size="lg"
      >
        <Text size="sm" c="dimmed" mb="md">
          系统不会发送邮件。创建后会生成一次性邀请链接，请手动复制并送给受邀者。
        </Text>
        <form onSubmit={inviteForm.onSubmit((values) => inviteMutation.mutate(values))}>
          <Stack>
            <TextInput
              label="邮箱"
              placeholder="newuser@example.com"
              required
              {...inviteForm.getInputProps('email')}
            />
            <TextInput
              label="姓名（可选）"
              placeholder="可留空，由受邀者填写"
              {...inviteForm.getInputProps('name')}
            />
            <MultiSelect
              label="初始群组"
              description="留空则自动加入 Members；不能分配权限高于自己的群组。"
              placeholder="默认 Members"
              data={(groupsQuery.data?.items ?? []).map((group) => ({
                value: group.id,
                label: group.name,
              }))}
              searchable
              clearable
              {...inviteForm.getInputProps('groupIds')}
            />
            <NumberInput
              label="有效期（小时）"
              description="1–168 小时，默认 48 小时"
              min={1}
              max={168}
              {...inviteForm.getInputProps('expiresInHours')}
            />
            <Group justify="flex-end" mt="sm">
              <Button variant="subtle" color="gray" onClick={() => setInviteOpen(false)}>
                取消
              </Button>
              <Button type="submit" loading={inviteMutation.isPending}>
                创建邀请
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      <Modal
        opened={Boolean(inviteResult)}
        onClose={() => setInviteResult(null)}
        title="邀请已创建"
        centered
      >
        {inviteResult ? (
          <Stack>
            <Text size="sm">
              为{' '}
              <Text span fw={600}>
                {inviteResult.email}
              </Text>{' '}
              创建的一次性邀请链接。有效期至 {formatDateTime(inviteResult.expiresAt)}。
            </Text>
            <TextInput
              label="邀请链接"
              value={inviteResult.inviteUrl}
              readOnly
              onFocus={(event) => event.currentTarget.select()}
            />
            <Group>
              <Button
                leftSection={<IconCopy size={15} />}
                onClick={() => void copyLink(inviteResult.inviteUrl)}
              >
                复制链接
              </Button>
            </Group>
            <Text size="xs" c="dimmed">
              链接只在此时生成并显示。系统不保存明文令牌；如遗失请撤销后重新邀请。
            </Text>
          </Stack>
        ) : null}
      </Modal>
    </PageContainer>
  );
}
