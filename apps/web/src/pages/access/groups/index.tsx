import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, Group, Paper, Text, ThemeIcon } from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { IconHierarchy, IconPlus, IconShieldLock, IconUsers } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  ScrollRegion,
} from '@/components/common/ui';
import { GroupDetailDrawer } from './GroupDetailDrawer';
import { GroupFormModal } from './GroupFormModal';
import { useCan, useMe } from '@/hooks/use-me';
import { api, getErrorMessage } from '@/lib/api-client';
import type {
  GroupDetail,
  GroupsResponse,
  PermissionDefinitionDto,
  UserItem,
  Paginated,
} from '@/lib/types';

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

  const openCreate = () => {
    setEditingGroup(null);
    setFormOpen(true);
  };
  const openEdit = (group: GroupDetail) => {
    setEditingGroup(group);
    setFormOpen(true);
  };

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

      <GroupDetailDrawer
        group={selectedGroup}
        tab={tab}
        setTab={setTab}
        memberIds={memberIds}
        setMemberIds={setMemberIds}
        permissionIds={permissionIds}
        setPermissionIds={setPermissionIds}
        users={usersQuery.data?.items ?? []}
        usersPending={usersQuery.isPending}
        usersError={usersQuery.isError}
        permissionGroups={permissionGroups}
        isMember={me.groups.some((group) => group.id === selectedGroup?.id)}
        canManage={can('group:manage')}
        canAssignMembers={can('group:assign-members')}
        canAssignPermissions={can('group:assign-permissions')}
        savingMembers={saveMembers.isPending}
        savingPermissions={savePermissions.isPending}
        onSaveMembers={() => saveMembers.mutate()}
        onSavePermissions={() => savePermissions.mutate()}
        onEdit={() => selectedGroup && openEdit(selectedGroup)}
        onDelete={() => selectedGroup && deleteGroup(selectedGroup)}
        onClose={() => setSelectedId(null)}
      />

      {formOpen ? (
        <GroupFormModal
          editingGroup={editingGroup}
          onClose={() => setFormOpen(false)}
          onSaved={(group) => {
            setFormOpen(false);
            if (!editingGroup) setSelectedId(group.id);
          }}
        />
      ) : null}
    </PageContainer>
  );
}
