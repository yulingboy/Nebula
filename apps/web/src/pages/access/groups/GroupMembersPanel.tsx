import { type ReactNode } from 'react';
import {
  Alert,
  Button,
  Group,
  MultiSelect,
  type MultiSelectProps,
  Stack,
  Tabs,
  Text,
} from '@mantine/core';

import type { GroupDetail, GroupMember } from '@/types';

interface GroupMembersPanelProps {
  memberIds: string[];
  setMemberIds: (ids: string[]) => void;
  membersChanged: boolean;
  canReadUsers: boolean;
  retryUsers: () => void;
  users: GroupMember[];
  userSearch: Pick<MultiSelectProps, 'onSearchChange' | 'scrollAreaProps' | 'loading'>;
  usersPending: boolean;
  usersError: boolean;
  canAssignMembers: boolean;
  memberConflict: ReactNode;
  savingMembers: boolean;
  onSaveMembers: () => void;
}
export function GroupMembersPanel({
  group,
  tab,
  memberIds,
  setMemberIds,
  membersChanged,
  canReadUsers,
  retryUsers,
  users,
  userSearch,
  usersPending,
  usersError,
  canAssignMembers,
  memberConflict,
  savingMembers,
  onSaveMembers,
}: GroupMembersPanelProps & { group: GroupDetail; tab: string | null }) {
  return (
    <Tabs.Panel
      value="members"
      pt="md"
      style={
        tab === 'members'
          ? {
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
            }
          : undefined
      }
    >
      {memberConflict}
      {group.systemKey === 'guests' ? (
        <Text size="sm">虚拟群组不管理成员。</Text>
      ) : canAssignMembers && canReadUsers ? (
        <Stack>
          <MultiSelect
            label="群组成员"
            placeholder={usersPending ? '正在加载用户…' : '搜索姓名或邮箱'}
            {...userSearch}
            description={
              group.systemKey === 'administrators'
                ? 'Administrators 必须保留至少一名已启用的管理员'
                : '成员变更会立即刷新其有效权限缓存'
            }
            data={users.map((user) => ({
              value: user.id,
              label: `${user.name} · ${user.email}${user.disabledAt ? '（已禁用）' : ''}`,
            }))}
            value={memberIds}
            onChange={setMemberIds}
            searchable
            clearable
            disabled={savingMembers}
            nothingFoundMessage="没有可选用户"
          />
          {usersError ? (
            <Alert color="orange" variant="default">
              用户列表加载失败。
              <Button variant="default" size="xs" onClick={retryUsers}>
                重试
              </Button>
            </Alert>
          ) : null}
          <Group justify="flex-end">
            <Button
              disabled={!!memberConflict || !membersChanged}
              loading={savingMembers}
              onClick={() => onSaveMembers()}
            >
              保存成员
            </Button>
          </Group>
        </Stack>
      ) : (
        <Stack gap="xs">
          {canAssignMembers && !canReadUsers && (
            <Alert variant="default" color="orange">
              编辑成员需要查看用户权限，当前仅可查看已有成员。
            </Alert>
          )}
          {group.members.length === 0 ? (
            <Text size="sm">暂无成员</Text>
          ) : (
            group.members.map((member) => (
              <Text key={member.id} size="sm">
                {member.name}{' '}
                <Text span size="xs">
                  {member.email}
                </Text>
              </Text>
            ))
          )}
        </Stack>
      )}
      {group.systemKey === 'administrators' && group.members.length > 0 ? (
        <Text size="xs" mt="sm">
          当前管理员：{group.members.map((member) => member.name).join('、')}
        </Text>
      ) : null}
    </Tabs.Panel>
  );
}
