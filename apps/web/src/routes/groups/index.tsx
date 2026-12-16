import { useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Checkbox,
  ColorInput,
  Drawer,
  Group,
  Modal,
  MultiSelect,
  Paper,
  ScrollArea,
  Stack,
  Tabs,
  Text,
  TextInput,
  Textarea,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import {
  IconHierarchy,
  IconKey,
  IconPencil,
  IconPlus,
  IconShieldLock,
  IconTrash,
  IconUsers,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  ScrollRegion,
} from '@/components/ui';
import { useCan, useMe } from '@/hooks/use-me';
import { api, getErrorMessage } from '@/lib/api-client';
import type {
  GroupDetail,
  GroupsResponse,
  PermissionDefinitionDto,
  UserItem,
  Paginated,
} from '@/lib/types';

type GroupForm = { name: string; description: string; color: string };

export function GroupsPage() {
  const me = useMe();
  const can = useCan();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<string | null>('members');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [permissionIds, setPermissionIds] = useState<string[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<GroupDetail | null>(null);

  const groupsQuery = useQuery({
    queryKey: ['groups'],
    queryFn: () => api.get<GroupsResponse>('/groups'),
  });
  const usersQuery = useQuery({
    queryKey: ['users', 'group-editor'],
    queryFn: () => api.get<Paginated<UserItem>>('/users', { page: 1, pageSize: 100 }),
    enabled: can('user:read'),
  });
  const permissionsQuery = useQuery({
    queryKey: ['permissions'],
    queryFn: () => api.get<{ items: PermissionDefinitionDto[]; groups: string[] }>('/permissions'),
    enabled: can('permission:read'),
  });

  const groups = groupsQuery.data?.items ?? [];
  const selectedGroup = groups.find((group) => group.id === selectedId) ?? null;
  const memberKey = selectedGroup?.members.map((member) => member.id).join(',') ?? '';
  const permissionKey = selectedGroup?.permissions.join(',') ?? '';
  useEffect(() => {
    setMemberIds(selectedGroup?.members.map((member) => member.id) ?? []);
    setPermissionIds(selectedGroup?.permissions ?? []);
    setTab('members');
    // memberKey / permissionKey 是所选群组数据的稳定指纹，变更时才重置草稿。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, memberKey, permissionKey]);

  const permissionItems = useMemo<PermissionDefinitionDto[]>(() => {
    if (permissionsQuery.data) return permissionsQuery.data.items;
    return (selectedGroup?.permissions ?? []).map((id) => ({
      id,
      name: id,
      description: '权限目录不可用，仅显示权限标识',
      group: '其他',
    }));
  }, [permissionsQuery.data, selectedGroup]);
  const permissionGroups = useMemo(() => {
    const map = new Map<string, PermissionDefinitionDto[]>();
    for (const item of permissionItems) {
      const list = map.get(item.group) ?? [];
      list.push(item);
      map.set(item.group, list);
    }
    return [...map.entries()];
  }, [permissionItems]);
  const refreshAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ['groups'] });
    await queryClient.invalidateQueries({ queryKey: ['me'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    await queryClient.invalidateQueries({ queryKey: ['group-options'] });
  };

  const form = useForm<GroupForm>({
    initialValues: { name: '', description: '', color: '#ED4B50' },
    validate: {
      name: (value) => (value.trim().length >= 2 ? null : '群组名称至少需要 2 个字符'),
      color: (value) => (/^#[0-9a-fA-F]{6}$/.test(value) ? null : '颜色格式应为 #RRGGBB'),
    },
  });
  const openCreate = () => {
    setEditingGroup(null);
    form.setValues({ name: '', description: '', color: '#ED4B50' });
    form.clearErrors();
    setFormOpen(true);
  };
  const openEdit = (group: GroupDetail) => {
    setEditingGroup(group);
    form.setValues({
      name: group.name,
      description: group.description ?? '',
      color: group.color ?? '#ED4B50',
    });
    form.clearErrors();
    setFormOpen(true);
  };
  const saveGroup = useMutation({
    mutationFn: (values: GroupForm) => {
      const payload = {
        ...(editingGroup?.type === 'CUSTOM' ? { name: values.name.trim() } : {}),
        description: values.description.trim(),
        color: values.color,
      };
      return editingGroup
        ? api.patch<GroupDetail>(`/groups/${editingGroup.id}`, payload)
        : api.post<GroupDetail>('/groups', { ...payload, name: values.name.trim() });
    },
    onSuccess: async (group) => {
      await refreshAll();
      setFormOpen(false);
      if (!editingGroup) setSelectedId(group.id);
      notifications.show({
        title: editingGroup ? '群组已更新' : '群组已创建',
        message: '操作已完成',
        color: 'green',
      });
    },
    onError: (error) =>
      notifications.show({ title: '保存失败', message: getErrorMessage(error), color: 'red' }),
  });

  const saveMembers = useMutation({
    mutationFn: () => {
      if (!selectedGroup) throw new Error('未选择群组');
      return api.put(`/groups/${selectedGroup.id}/members`, { userIds: memberIds });
    },
    onSuccess: async () => {
      await refreshAll();
      notifications.show({
        title: '成员已更新',
        message: '权限缓存版本已失效，新授权立即生效',
        color: 'green',
      });
    },
    onError: (error) =>
      notifications.show({ title: '成员保存失败', message: getErrorMessage(error), color: 'red' }),
  });
  const savePermissions = useMutation({
    mutationFn: () => {
      if (!selectedGroup) throw new Error('未选择群组');
      return api.put(`/groups/${selectedGroup.id}/permissions`, { permissions: permissionIds });
    },
    onSuccess: async () => {
      await refreshAll();
      notifications.show({ title: '群组权限已更新', message: '操作已完成', color: 'green' });
    },
    onError: (error) =>
      notifications.show({ title: '权限保存失败', message: getErrorMessage(error), color: 'red' }),
  });
  const deleteGroup = (group: GroupDetail) => {
    modals.openConfirmModal({
      title: '删除群组',
      centered: true,
      children: (
        <Text size="sm">
          删除自定义群组「{group.name}」后，其成员关系、权限和资源授权将一并移除。此操作不可撤销。
        </Text>
      ),
      labels: { confirm: '删除群组', cancel: '取消' },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await api.delete(`/groups/${group.id}`);
          await refreshAll();
          setSelectedId(null);
          notifications.show({ title: '群组已删除', message: '操作已完成', color: 'green' });
        } catch (error) {
          notifications.show({ title: '删除失败', message: getErrorMessage(error), color: 'red' });
        }
      },
    });
  };

  return (
    <PageContainer size="wide">
      <PageHeader
        title="群组管理"
        description="访问控制完全由群组与资源 ACL 构成，不引入角色表或角色体系。内置 Administrators / Members / Guests 不可删除。"
        actions={
          can('group:manage') ? (
            <Button leftSection={<IconPlus size={16} />} onClick={openCreate}>
              新建群组
            </Button>
          ) : undefined
        }
      />
      <ScrollRegion className="pr-1">
        {groupsQuery.isPending ? (
          <LoadingState label="正在加载群组…" />
        ) : groupsQuery.isError ? (
          <ErrorState error={groupsQuery.error} onRetry={() => void groupsQuery.refetch()} />
        ) : groups.length === 0 ? (
          <EmptyState icon={<IconHierarchy size={22} />} title="没有群组" />
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {groups.map((group) => (
              <Paper
                key={group.id}
                p="lg"
                component="button"
                type="button"
                onClick={() => setSelectedId(group.id)}
                className="text-left transition-colors hover:bg-[var(--mantine-color-default-hover)]"
                style={{ display: 'block', width: '100%' }}
              >
                <Group justify="space-between" align="flex-start" wrap="nowrap" mb="sm">
                  <Group gap="sm" wrap="nowrap">
                    <ThemeIcon size={38} radius="md" variant="light" color={group.color ?? 'gray'}>
                      {group.systemKey === 'administrators' ? (
                        <IconShieldLock size={19} />
                      ) : (
                        <IconUsers size={19} />
                      )}
                    </ThemeIcon>
                    <div className="min-w-0">
                      <Text fw={600} truncate>
                        {group.name}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {group.type === 'SYSTEM' ? '内置系统群组' : '自定义群组'}
                      </Text>
                    </div>
                  </Group>
                  <Badge
                    size="xs"
                    variant="light"
                    color={group.type === 'SYSTEM' ? 'gray' : 'blue'}
                  >
                    {group.type === 'SYSTEM' ? 'SYSTEM' : 'CUSTOM'}
                  </Badge>
                </Group>
                <Text size="sm" c="dimmed" lineClamp={2} mih={40}>
                  {group.description || '暂无描述'}
                </Text>
                <Group gap="lg" mt="sm">
                  <Text size="xs" c="dimmed">
                    <Text span fw={600} c="var(--mantine-color-text)">
                      {group.members.length}
                    </Text>{' '}
                    位成员
                  </Text>
                  <Text size="xs" c="dimmed">
                    <Text span fw={600} c="var(--mantine-color-text)">
                      {group.permissions.length}
                    </Text>{' '}
                    项权限
                  </Text>
                  <Text size="xs" c="dimmed">
                    <Text span fw={600} c="var(--mantine-color-text)">
                      {group.counts.appAccess +
                        group.counts.boardAccess +
                        group.counts.integrationAccess}
                    </Text>{' '}
                    个资源授权
                  </Text>
                </Group>
              </Paper>
            ))}
          </div>
        )}
      </ScrollRegion>

      <Drawer
        opened={Boolean(selectedGroup)}
        onClose={() => setSelectedId(null)}
        position="right"
        size="lg"
        title={selectedGroup ? `群组详情：${selectedGroup.name}` : '群组详情'}
      >
        {selectedGroup ? (
          <Stack gap="md">
            <Group justify="space-between" align="flex-start">
              <div>
                <Group gap="xs">
                  <Title order={3}>{selectedGroup.name}</Title>
                  <Badge
                    size="xs"
                    variant="light"
                    color={selectedGroup.type === 'SYSTEM' ? 'gray' : 'blue'}
                  >
                    {selectedGroup.type === 'SYSTEM' ? '系统群组' : '自定义群组'}
                  </Badge>
                </Group>
                <Text size="sm" c="dimmed" mt={4}>
                  {selectedGroup.description || '暂无描述'}
                </Text>
              </div>
              <Group gap={4}>
                {can('group:manage') && selectedGroup.systemKey !== 'administrators' ? (
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    aria-label="编辑群组"
                    onClick={() => openEdit(selectedGroup)}
                  >
                    <IconPencil size={17} />
                  </ActionIcon>
                ) : null}
                {can('group:manage') && selectedGroup.type === 'CUSTOM' ? (
                  <ActionIcon
                    variant="subtle"
                    color="red"
                    aria-label="删除群组"
                    onClick={() => deleteGroup(selectedGroup)}
                  >
                    <IconTrash size={17} />
                  </ActionIcon>
                ) : null}
              </Group>
            </Group>
            {selectedGroup.systemKey === 'guests' ? (
              <Alert color="gray" variant="light">
                Guests 是匿名访问公开资源的虚拟群组，不对应实际用户成员。匿名公开访问尚未启用。
              </Alert>
            ) : null}
            <Tabs value={tab} onChange={setTab}>
              <Tabs.List>
                <Tabs.Tab value="members" leftSection={<IconUsers size={15} />}>
                  成员（{selectedGroup.members.length}）
                </Tabs.Tab>
                <Tabs.Tab value="permissions" leftSection={<IconKey size={15} />}>
                  权限（{selectedGroup.permissions.length}）
                </Tabs.Tab>
              </Tabs.List>
              <Tabs.Panel value="members" pt="md">
                {selectedGroup.systemKey === 'guests' ? (
                  <Text c="dimmed" size="sm">
                    虚拟群组不管理成员。
                  </Text>
                ) : can('group:assign-members') ? (
                  <Stack>
                    <MultiSelect
                      label="群组成员"
                      description={
                        selectedGroup.systemKey === 'administrators'
                          ? 'Administrators 必须保留至少一名已启用的管理员'
                          : '成员变更会立即刷新其有效权限缓存'
                      }
                      data={(usersQuery.data?.items ?? []).map((user) => ({
                        value: user.id,
                        label: `${user.name} · ${user.email}${user.disabledAt ? '（已禁用）' : ''}`,
                      }))}
                      value={memberIds}
                      onChange={setMemberIds}
                      searchable
                      clearable
                      disabled={usersQuery.isPending || usersQuery.isError}
                      nothingFoundMessage="没有可选用户"
                    />
                    {usersQuery.isError ? (
                      <Alert color="orange" variant="light">
                        无法读取用户列表；仍会显示当前成员 ID。
                      </Alert>
                    ) : null}
                    <Group justify="flex-end">
                      <Button loading={saveMembers.isPending} onClick={() => saveMembers.mutate()}>
                        保存成员
                      </Button>
                    </Group>
                  </Stack>
                ) : (
                  <Stack gap="xs">
                    {selectedGroup.members.length === 0 ? (
                      <Text c="dimmed" size="sm">
                        暂无成员
                      </Text>
                    ) : (
                      selectedGroup.members.map((member) => (
                        <Text key={member.id} size="sm">
                          {member.name}{' '}
                          <Text span c="dimmed" size="xs">
                            {member.email}
                          </Text>
                        </Text>
                      ))
                    )}
                  </Stack>
                )}
                {selectedGroup.systemKey === 'administrators' &&
                selectedGroup.members.length > 0 ? (
                  <Text size="xs" c="dimmed" mt="sm">
                    当前管理员：{selectedGroup.members.map((member) => member.name).join('、')}
                  </Text>
                ) : null}
              </Tabs.Panel>
              <Tabs.Panel value="permissions" pt="md">
                {selectedGroup.systemKey === 'administrators' ? (
                  <Alert color="gray" variant="light" mb="md">
                    Administrators 始终拥有全部已定义权限，该集合因安全设计不可编辑。
                  </Alert>
                ) : null}
                <ScrollArea.Autosize mah={480} type="auto" offsetScrollbars>
                  <Stack gap="md">
                    {permissionGroups.map(([groupName, items]) => (
                      <div key={groupName}>
                        <Text fw={600} size="sm" mb={4}>
                          {groupName}
                        </Text>
                        <Stack gap={4}>
                          {items.map((permission) => (
                            <Checkbox
                              key={permission.id}
                              checked={permissionIds.includes(permission.id)}
                              onChange={(event) =>
                                setPermissionIds((current) =>
                                  event.currentTarget.checked
                                    ? [...new Set([...current, permission.id])]
                                    : current.filter((id) => id !== permission.id),
                                )
                              }
                              disabled={
                                !can('group:assign-permissions') ||
                                selectedGroup.systemKey === 'administrators' ||
                                savePermissions.isPending
                              }
                              label={
                                <div>
                                  <Text span size="sm">
                                    {permission.name}
                                  </Text>
                                  <Text span size="xs" c="dimmed" ff="monospace" ml={8}>
                                    {permission.id}
                                  </Text>
                                  <Text size="xs" c="dimmed">
                                    {permission.description}
                                  </Text>
                                </div>
                              }
                            />
                          ))}
                        </Stack>
                      </div>
                    ))}
                  </Stack>
                </ScrollArea.Autosize>
                {can('group:assign-permissions') && selectedGroup.systemKey !== 'administrators' ? (
                  <Group justify="flex-end" mt="md">
                    <Button
                      loading={savePermissions.isPending}
                      onClick={() => savePermissions.mutate()}
                    >
                      保存权限
                    </Button>
                  </Group>
                ) : null}
              </Tabs.Panel>
            </Tabs>
            {me.groups.some((group) => group.id === selectedGroup.id) ? (
              <Text size="xs" c="dimmed">
                你属于此群组。
              </Text>
            ) : null}
          </Stack>
        ) : null}
      </Drawer>

      <Modal
        opened={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingGroup ? '编辑群组' : '新建群组'}
        centered
      >
        <form onSubmit={form.onSubmit((values) => saveGroup.mutate(values))}>
          <Stack>
            <TextInput
              label="群组名称"
              placeholder="例如：运维团队"
              required
              disabled={editingGroup?.type === 'SYSTEM'}
              {...form.getInputProps('name')}
            />
            {editingGroup?.type === 'SYSTEM' ? (
              <Text size="xs" c="dimmed">
                系统群组名称不可修改。
              </Text>
            ) : null}
            <Textarea label="描述" minRows={2} {...form.getInputProps('description')} />
            <ColorInput
              label="颜色"
              format="hex"
              swatches={['#ED4B50', '#228BE6', '#12B886', '#F08C00', '#7950F2', '#868E96']}
              {...form.getInputProps('color')}
            />
            <Group justify="flex-end" mt="sm">
              <Button variant="subtle" color="gray" onClick={() => setFormOpen(false)}>
                取消
              </Button>
              <Button type="submit" loading={saveGroup.isPending}>
                {editingGroup ? '保存修改' : '创建群组'}
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </PageContainer>
  );
}
