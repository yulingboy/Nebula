import type { Dispatch, SetStateAction } from 'react';
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Checkbox,
  Drawer,
  Group,
  MultiSelect,
  ScrollArea,
  Stack,
  Tabs,
  Text,
  Title,
} from '@mantine/core';
import { IconKey, IconPencil, IconTrash, IconUsers } from '@tabler/icons-react';
import type { GroupDetail, PermissionDefinitionDto, UserItem } from '@/lib/types';

export interface GroupDetailDrawerProps {
  group: GroupDetail | null;
  tab: string | null;
  setTab: (value: string | null) => void;
  memberIds: string[];
  setMemberIds: Dispatch<SetStateAction<string[]>>;
  permissionIds: string[];
  setPermissionIds: Dispatch<SetStateAction<string[]>>;
  users: UserItem[];
  usersPending: boolean;
  usersError: boolean;
  permissionGroups: Array<[string, PermissionDefinitionDto[]]>;
  isMember: boolean;
  canManage: boolean;
  canAssignMembers: boolean;
  canAssignPermissions: boolean;
  savingMembers: boolean;
  savingPermissions: boolean;
  onSaveMembers: () => void;
  onSavePermissions: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function GroupDetailDrawer({
  group,
  tab,
  setTab,
  memberIds,
  setMemberIds,
  permissionIds,
  setPermissionIds,
  users,
  usersPending,
  usersError,
  permissionGroups,
  isMember,
  canManage,
  canAssignMembers,
  canAssignPermissions,
  savingMembers,
  savingPermissions,
  onSaveMembers,
  onSavePermissions,
  onEdit,
  onDelete,
  onClose,
}: GroupDetailDrawerProps) {
  return (
    <Drawer
      opened={Boolean(group)}
      onClose={onClose}
      position="right"
      size="lg"
      title={group ? `群组详情：${group.name}` : '群组详情'}
    >
      {group ? (
        <Stack gap="md">
          <Group justify="space-between" align="flex-start">
            <div>
              <Group gap="xs">
                <Title order={3}>{group.name}</Title>
                <Badge size="xs" variant="light" color={group.type === 'SYSTEM' ? 'gray' : 'blue'}>
                  {group.type === 'SYSTEM' ? '系统群组' : '自定义群组'}
                </Badge>
              </Group>
              <Text size="sm" c="dimmed" mt={4}>
                {group.description || '暂无描述'}
              </Text>
            </div>
            <Group gap={4}>
              {canManage && group.systemKey !== 'administrators' ? (
                <ActionIcon variant="subtle" color="gray" aria-label="编辑群组" onClick={onEdit}>
                  <IconPencil size={17} />
                </ActionIcon>
              ) : null}
              {canManage && group.type === 'CUSTOM' ? (
                <ActionIcon variant="subtle" color="red" aria-label="删除群组" onClick={onDelete}>
                  <IconTrash size={17} />
                </ActionIcon>
              ) : null}
            </Group>
          </Group>
          {group.systemKey === 'guests' ? (
            <Alert color="gray" variant="light">
              Guests 是匿名访问公开资源的虚拟群组，不对应实际用户成员。匿名公开访问尚未启用。
            </Alert>
          ) : null}
          <Tabs value={tab} onChange={setTab}>
            <Tabs.List>
              <Tabs.Tab value="members" leftSection={<IconUsers size={15} />}>
                成员（{group.members.length}）
              </Tabs.Tab>
              <Tabs.Tab value="permissions" leftSection={<IconKey size={15} />}>
                权限（{group.permissions.length}）
              </Tabs.Tab>
            </Tabs.List>
            <Tabs.Panel value="members" pt="md">
              {group.systemKey === 'guests' ? (
                <Text c="dimmed" size="sm">
                  虚拟群组不管理成员。
                </Text>
              ) : canAssignMembers ? (
                <Stack>
                  <MultiSelect
                    label="群组成员"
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
                    disabled={usersPending || usersError}
                    nothingFoundMessage="没有可选用户"
                  />
                  {usersError ? (
                    <Alert color="orange" variant="light">
                      无法读取用户列表；仍会显示当前成员 ID。
                    </Alert>
                  ) : null}
                  <Group justify="flex-end">
                    <Button loading={savingMembers} onClick={() => onSaveMembers()}>
                      保存成员
                    </Button>
                  </Group>
                </Stack>
              ) : (
                <Stack gap="xs">
                  {group.members.length === 0 ? (
                    <Text c="dimmed" size="sm">
                      暂无成员
                    </Text>
                  ) : (
                    group.members.map((member) => (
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
              {group.systemKey === 'administrators' && group.members.length > 0 ? (
                <Text size="xs" c="dimmed" mt="sm">
                  当前管理员：{group.members.map((member) => member.name).join('、')}
                </Text>
              ) : null}
            </Tabs.Panel>
            <Tabs.Panel value="permissions" pt="md">
              {group.systemKey === 'administrators' ? (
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
                              !canAssignPermissions ||
                              group.systemKey === 'administrators' ||
                              savingPermissions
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
              {canAssignPermissions && group.systemKey !== 'administrators' ? (
                <Group justify="flex-end" mt="md">
                  <Button loading={savingPermissions} onClick={() => onSavePermissions()}>
                    保存权限
                  </Button>
                </Group>
              ) : null}
            </Tabs.Panel>
          </Tabs>
          {isMember ? (
            <Text size="xs" c="dimmed">
              你属于此群组。
            </Text>
          ) : null}
        </Stack>
      ) : null}
    </Drawer>
  );
}
