import { GroupMembersPanel } from './GroupMembersPanel';
import { GroupPermissionsPanel } from './GroupPermissionsPanel';
import { keys } from '@/app/query-keys';
import { useRemoteOptions } from '@/hooks/use-remote-options';
import { invalidateMembership } from '@/app/query-client';
import { ApiError } from '@workspace/api-client';
import { memberChanges, rebaseDraft, type AccessDraft } from './draft';
import { useMemo, useState, type SetStateAction } from 'react';
import { Alert, Drawer, Button, Group, Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ErrorState, LoadingState } from '@/components/common/ui';
import { GroupDetailDrawer } from './GroupDetailDrawer';

import { useCan, useMe } from '@/hooks/use-me';
import {
  deleteGroup as deleteGroupRequest,
  listPermissions,
  userOptions,
  getGroup,
  updateGroupMembers,
  updateGroupPermissions,
} from '@/api';
import type { GroupMember, GroupDetail, PermissionDefinitionDto } from '@/types';
import { groupPermissionCatalog } from '@/utils/permission-groups';

// 每个群组独立挂载，切换群组时同步清除草稿、搜索和已选候选项。
export function GroupEditor({
  selectedId,
  openEdit,
  onClose,
}: {
  selectedId: string;
  openEdit: (group: GroupDetail) => void;
  onClose: () => void;
}) {
  const me = useMe();
  const can = useCan();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<string | null>('members');
  const [members, setMembers] = useState<AccessDraft | null>(null);
  const [permissions, setPermissions] = useState<AccessDraft | null>(null);
  const detail = useQuery({
    queryKey: keys.groupDetail(selectedId),
    queryFn: ({ signal }) => getGroup(selectedId, signal),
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
          onClose();
          queryClient.removeQueries({ queryKey: keys.groupDetail(group.id) });
          await refreshAll();
          notifications.show({ title: '群组已删除', message: '操作已完成', color: 'green' });
        } catch {
          // API 客户端已统一提示错误。
        }
      },
    });
  };
  if (!selectedGroup)
    return (
      <Drawer opened position="right" size={780} onClose={onClose} title="群组详情">
        {detail.isError ? (
          <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
        ) : (
          <LoadingState label="正在加载群组详情…" />
        )}
      </Drawer>
    );
  return (
    <GroupDetailDrawer
      group={selectedGroup}
      tab={tab}
      setTab={setTab}
      isMember={me.groups.some((group) => group.id === selectedGroup?.id)}
      canManage={can('group:manage')}
      onEdit={() => openEdit(selectedGroup)}
      onDelete={() => deleteGroup(selectedGroup)}
      onClose={() => {
        if (!saveMembers.isPending && !savePermissions.isPending) onClose();
      }}
    >
      <GroupMembersPanel
        group={selectedGroup}
        tab={tab}
        memberIds={memberIds}
        setMemberIds={(ids) => {
          const selected = new Set(ids);
          setPinned(candidates.filter((user) => selected.has(user.id)));
          setMembers({
            ids,
            original: members?.original ?? selectedGroup.members.map((m) => m.id),
            version: members?.version ?? selectedGroup.memberVersion,
          });
        }}
        memberConflict={conflictNotice('members')}
        membersChanged={!!members}
        canReadUsers={can('user:read')}
        retryUsers={() => void usersQuery.refetch()}
        users={candidates}
        userSearch={users.options}
        usersPending={usersQuery.isPending}
        usersError={usersQuery.isError}
        canAssignMembers={can('group:assign-members')}
        savingMembers={saveMembers.isPending}
        onSaveMembers={() => saveMembers.mutate()}
      />
      <GroupPermissionsPanel
        group={selectedGroup}
        tab={tab}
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
        permissionsChanged={!!permissions}
        permissionIds={permissionIds}
        setPermissionIds={setPermissionIds}
        permissionGroups={permissionGroups}
        canAssignPermissions={
          can('group:assign-permissions') && (!can('permission:read') || permissionsQuery.isSuccess)
        }
        savingPermissions={savePermissions.isPending}
        onSavePermissions={() => savePermissions.mutate()}
      />
    </GroupDetailDrawer>
  );
}
