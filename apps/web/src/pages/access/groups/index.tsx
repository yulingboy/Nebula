import { keys } from '@/app/query-keys';
import { useRemoteOptions } from '@/hooks/use-remote-options';
import { invalidateMembership } from '@/app/query-client';
import { ApiError } from '@workspace/api-client';
import { memberChanges, rebaseDraft, type AccessDraft } from './draft';
import { useMemo, useState, type SetStateAction } from 'react';
import { Alert, Drawer, Badge, Button, Group, Paper, Text, ThemeIcon } from '@mantine/core';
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
import {
  deleteGroup as deleteGroupRequest,
  listGroups,
  listPermissions,
  userOptions,
  getGroup,
  updateGroupMembers,
  updateGroupPermissions,
} from '@/api';
import type { GroupMember, GroupDetail, PermissionDefinitionDto } from '@/types';
import { groupPermissionCatalog } from '@/utils/permission-groups';

export function GroupsPage() {
  const me = useMe();
  const can = useCan();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<string | null>('members');
  const [members, setMembers] = useState<AccessDraft | null>(null);
  const [permissions, setPermissions] = useState<AccessDraft | null>(null);
  function selectGroup(id: string | null) {
    users.reset();
    setPinned([]);
    setSelectedId(id);
    setMembers(null);
    setPermissions(null);
    setTab('members');
  }
  const [formOpen, setFormOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<GroupDetail | null>(null);

  const groupsQuery = useQuery({
    queryKey: keys.groupList,
    queryFn: listGroups,
  });
  const groups = groupsQuery.data?.items ?? [];
  const detail = useQuery({
    queryKey: keys.groupDetail(selectedId),
    queryFn: ({ signal }) => getGroup(selectedId!, signal),
    enabled: !!selectedId,
  });
  const selectedGroup = detail.data ?? null;
  const [pinned, setPinned] = useState<GroupMember[]>([]);
  const users = useRemoteOptions(
    keys.users,
    !!selectedGroup &&
      tab === 'members' &&
      selectedGroup.systemKey !== 'guests' &&
      can('group:assign-members') &&
      can('user:read'),
    userOptions,
  );
  const usersQuery = users.query;
  const candidates = useMemo(
    () => [
      ...new Map(
        [...pinned, ...(selectedGroup?.members ?? []), ...users.items].map((user) => [
          user.id,
          user,
        ]),
      ).values(),
    ],
    [pinned, selectedGroup, users.items],
  );
  const permissionsQuery = useQuery({
    queryKey: keys.permissions,
    queryFn: listPermissions,
    enabled: !!selectedGroup && tab === 'permissions' && can('permission:read'),
  });

  const memberIds = members?.ids ?? selectedGroup?.members.map((m) => m.id) ?? [];
  const permissionIds = permissions?.ids ?? selectedGroup?.permissions ?? [];
  function setPermissionIds(action: SetStateAction<string[]>) {
    if (!selectedGroup) return;
    setPermissions((prev) => ({
      original: prev?.original ?? selectedGroup.permissions,
      version: prev?.version ?? selectedGroup.permissionVersion,
      ids: typeof action === 'function' ? action(prev?.ids ?? selectedGroup.permissions) : action,
    }));
  }
  function conflictNotice(kind: 'members' | 'permissions') {
    const isMembers = kind === 'members';
    const draft = isMembers ? members : permissions;
    const setDraft = isMembers ? setMembers : setPermissions;
    if (!draft || !selectedGroup) return null;
    const version = isMembers ? selectedGroup.memberVersion : selectedGroup.permissionVersion;
    if (draft.version === version) return null;
    const latest = isMembers
      ? selectedGroup.members.map((item) => item.id)
      : selectedGroup.permissions;
    const { added, removed } = memberChanges(draft.original, latest);
    const names = new Map(candidates.map((user) => [user.id, user.name]));
    const describe = (ids: string[]) =>
      ids.map((id) => (isMembers ? (names.get(id) ?? id) : id)).join('、');
    return (
      <Alert variant="default" color="orange" title="其他管理员已修改此列表" mb="sm">
        <div className="max-h-28 overflow-y-auto break-all">
          {added.length > 0 && <div>对方新增了 {describe(added)}</div>}
          {removed.length > 0 && <div>对方移除了 {describe(removed)}</div>}
        </div>
        合并后请核对列表，再手动保存。
        <Group mt="xs">
          <Button size="xs" variant="default" onClick={() => setDraft(null)}>
            放弃草稿，查看最新列表
          </Button>
          <Button size="xs" onClick={() => setDraft(rebaseDraft(draft, latest, version))}>
            合并我的修改
          </Button>
        </Group>
      </Alert>
    );
  }
  const permissionItems = useMemo<PermissionDefinitionDto[]>(() => {
    if (permissionsQuery.data) return permissionsQuery.data.items;
    return (selectedGroup?.permissions ?? []).map((id) => ({
      id,
      name: id,
      description: '权限目录不可用，仅显示权限标识',
      group: '其他',
    }));
  }, [permissionsQuery.data, selectedGroup]);
  const permissionGroups = useMemo(
    () => groupPermissionCatalog(permissionItems),
    [permissionItems],
  );
  const refreshAll = () => invalidateMembership(queryClient);

  const openCreate = () => {
    setEditingGroup(null);
    setFormOpen(true);
  };
  const openEdit = (group: GroupDetail) => {
    setEditingGroup(group);
    setFormOpen(true);
  };

  async function handleConflict(error: Error) {
    if (error instanceof ApiError && error.status === 409) {
      const result = await detail.refetch();
      if (result.isError)
        notifications.show({
          color: 'red',
          message: '最新数据加载失败，草稿已保留。请稍后重试保存。',
        });
    }
  }
  const saveMembers = useMutation({
    mutationFn: () => {
      if (!selectedGroup) throw new Error('未选择群组');
      if (!members) throw new Error('未修改成员');
      return updateGroupMembers(selectedGroup.id, {
        ...memberChanges(members.original, members.ids),
        version: members.version,
      });
    },
    onError: handleConflict,
    onSuccess: async () => {
      await refreshAll();
      setMembers(null);
      notifications.show({
        title: '成员已更新',
        message: '权限缓存版本已失效，新授权立即生效',
        color: 'green',
      });
    },
  });
  const savePermissions = useMutation({
    mutationFn: () => {
      if (!selectedGroup) throw new Error('未选择群组');
      if (!permissions) throw new Error('未修改权限');
      return updateGroupPermissions(selectedGroup.id, permissions.ids, permissions.version);
    },
    onError: handleConflict,
    onSuccess: async () => {
      await refreshAll();
      setPermissions(null);
      notifications.show({ title: '群组权限已更新', message: '操作已完成', color: 'green' });
    },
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
          await deleteGroupRequest(group.id);
          selectGroup(null);
          queryClient.removeQueries({ queryKey: keys.groupDetail(group.id) });
          await refreshAll();
          notifications.show({ title: '群组已删除', message: '操作已完成', color: 'green' });
        } catch {
          // API 客户端已统一提示错误。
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
                onClick={() => selectGroup(group.id)}
                className="text-left transition-colors hover:bg-[var(--mantine-color-default-hover)]"
                display="block"
                w="100%"
              >
                <Group justify="space-between" align="flex-start" wrap="nowrap" mb="sm">
                  <Group gap="sm" wrap="nowrap">
                    <ThemeIcon size={38} variant="default" color={group.color ?? 'gray'}>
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
                      <Text size="xs">
                        {group.type === 'SYSTEM' ? '内置系统群组' : '自定义群组'}
                      </Text>
                    </div>
                  </Group>
                  <Badge
                    size="xs"
                    variant="default"
                    color={group.type === 'SYSTEM' ? 'gray' : 'blue'}
                  >
                    {group.type === 'SYSTEM' ? 'SYSTEM' : 'CUSTOM'}
                  </Badge>
                </Group>
                <Text size="sm" lineClamp={2} mih={40}>
                  {group.description || '暂无描述'}
                </Text>
                <Group gap="lg" mt="sm">
                  <Text size="xs">
                    <Text span fw={600} c="var(--mantine-color-text)">
                      {group.counts.members}
                    </Text>{' '}
                    位成员
                  </Text>
                  <Text size="xs">
                    <Text span fw={600} c="var(--mantine-color-text)">
                      {group.counts.permissions}
                    </Text>{' '}
                    项权限
                  </Text>
                  <Text size="xs">
                    <Text span fw={600} c="var(--mantine-color-text)">
                      {group.counts.appAccess}
                    </Text>{' '}
                    个应用授权
                  </Text>
                </Group>
              </Paper>
            ))}
          </div>
        )}
      </ScrollRegion>

      {selectedId && !selectedGroup && (
        <Drawer
          opened
          position="right"
          size={780}
          onClose={() => selectGroup(null)}
          title="群组详情"
        >
          {detail.isError ? (
            <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
          ) : (
            <LoadingState label="正在加载群组详情…" />
          )}
        </Drawer>
      )}
      <GroupDetailDrawer
        group={selectedGroup}
        tab={tab}
        setTab={setTab}
        memberIds={memberIds}
        setMemberIds={(ids) => {
          if (!selectedGroup) return;
          const selected = new Set(ids);
          setPinned(candidates.filter((user) => selected.has(user.id)));
          setMembers({
            ids,
            original: members?.original ?? selectedGroup.members.map((m) => m.id),
            version: members?.version ?? selectedGroup.memberVersion,
          });
        }}
        memberConflict={conflictNotice('members')}
        permissionConflict={
          can('permission:read') && permissionsQuery.isError ? (
            <ErrorState
              error={permissionsQuery.error}
              onRetry={() => void permissionsQuery.refetch()}
            />
          ) : can('permission:read') && permissionsQuery.isPending ? (
            <LoadingState label="正在加载权限…" />
          ) : (
            conflictNotice('permissions')
          )
        }
        membersChanged={!!members}
        permissionsChanged={!!permissions}
        canReadUsers={can('user:read')}
        retryUsers={() => void usersQuery.refetch()}
        permissionIds={permissionIds}
        setPermissionIds={setPermissionIds}
        users={candidates}
        userSearch={users.options}
        usersPending={usersQuery.isPending}
        usersError={usersQuery.isError}
        permissionGroups={permissionGroups}
        isMember={me.groups.some((group) => group.id === selectedGroup?.id)}
        canManage={can('group:manage')}
        canAssignMembers={can('group:assign-members')}
        canAssignPermissions={
          can('group:assign-permissions') && (!can('permission:read') || permissionsQuery.isSuccess)
        }
        savingMembers={saveMembers.isPending}
        savingPermissions={savePermissions.isPending}
        onSaveMembers={() => saveMembers.mutate()}
        onSavePermissions={() => savePermissions.mutate()}
        onEdit={() => selectedGroup && openEdit(selectedGroup)}
        onDelete={() => selectedGroup && deleteGroup(selectedGroup)}
        onClose={() => {
          if (!saveMembers.isPending && !savePermissions.isPending) selectGroup(null);
        }}
      />

      {formOpen ? (
        <GroupFormModal
          editingGroup={editingGroup}
          onClose={() => setFormOpen(false)}
          onSaved={(group) => {
            setFormOpen(false);
            if (!editingGroup) selectGroup(group.id);
          }}
        />
      ) : null}
    </PageContainer>
  );
}
