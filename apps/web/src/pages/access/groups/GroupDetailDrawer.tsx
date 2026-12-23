import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
  type Dispatch,
  type SetStateAction,
} from 'react';
import {
  Accordion,
  ActionIcon,
  Alert,
  Badge,
  Button,
  Checkbox,
  Drawer,
  Group,
  MultiSelect,
  type MultiSelectProps,
  ScrollArea,
  Stack,
  Tabs,
  Text,
  TextInput,
  ThemeIcon,
  Title,
} from '@mantine/core';
import {
  IconApps,
  IconKey,
  IconPencil,
  IconSearch,
  IconShieldLock,
  IconTrash,
  IconUsers,
} from '@tabler/icons-react';
import type { GroupDetail, PermissionDefinitionDto, GroupMember } from '@/types';
import type { PermissionAppGroup } from '@/utils/permission-groups';

export interface GroupDetailDrawerProps {
  group: GroupDetail | null;
  tab: string | null;
  setTab: (value: string | null) => void;
  memberIds: string[];
  setMemberIds: (ids: string[]) => void;
  membersChanged: boolean;
  permissionsChanged: boolean;
  canReadUsers: boolean;
  retryUsers: () => void;
  permissionIds: string[];
  setPermissionIds: Dispatch<SetStateAction<string[]>>;
  users: GroupMember[];
  userSearch: Pick<MultiSelectProps, 'onSearchChange' | 'scrollAreaProps' | 'loading'>;
  usersPending: boolean;
  usersError: boolean;
  permissionGroups: PermissionAppGroup[];
  isMember: boolean;
  canManage: boolean;
  canAssignMembers: boolean;
  canAssignPermissions: boolean;
  memberConflict: ReactNode;
  permissionConflict: ReactNode;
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
  membersChanged,
  permissionsChanged,
  canReadUsers,
  retryUsers,
  permissionIds,
  setPermissionIds,
  users,
  userSearch,
  usersPending,
  usersError,
  permissionGroups,
  isMember,
  canManage,
  canAssignMembers,
  canAssignPermissions,
  memberConflict,
  permissionConflict,
  savingMembers,
  savingPermissions,
  onSaveMembers,
  onSavePermissions,
  onEdit,
  onDelete,
  onClose,
}: GroupDetailDrawerProps) {
  const [search, setSearch] = useState('');
  const [openedApps, setOpenedApps] = useState<string[]>([]);

  useEffect(() => {
    setSearch('');
    setOpenedApps([]);
  }, [group?.id]);

  const filteredGroups = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return permissionGroups;
    return permissionGroups.flatMap((app) => {
      const modules = app.modules
        .map((module) => ({
          ...module,
          items: module.items.filter((item) =>
            [item.name, item.id, item.description, module.label, app.name]
              .filter(Boolean)
              .join('\n')
              .toLowerCase()
              .includes(term),
          ),
        }))
        .filter((module) => module.items.length > 0);
      return modules.length > 0 ? [{ ...app, modules }] : [];
    });
  }, [permissionGroups, search]);

  useEffect(() => {
    if (!search.trim()) return;
    setOpenedApps((current) => [...new Set([...current, ...filteredGroups.map((app) => app.key)])]);
  }, [filteredGroups, search]);

  const permissionsEditable =
    canAssignPermissions && group?.systemKey !== 'administrators' && !savingPermissions;

  const togglePermission = (id: string, checked: boolean) => {
    setPermissionIds((current) =>
      checked ? [...new Set([...current, id])] : current.filter((item) => item !== id),
    );
  };

  const toggleModule = (items: PermissionDefinitionDto[], checked: boolean) => {
    const ids = items.map((item) => item.id);
    setPermissionIds((current) => {
      if (checked) return [...new Set([...current, ...ids])];
      const removed = new Set(ids);
      return current.filter((id) => !removed.has(id));
    });
  };

  const visibleIds = filteredGroups.flatMap((app) =>
    app.modules.flatMap((module) => module.items.map((item) => item.id)),
  );

  return (
    <Drawer
      opened={Boolean(group)}
      onClose={onClose}
      position="right"
      size={780}
      title={group ? `群组详情：${group.name}` : '群组详情'}
      styles={{
        content: { display: 'flex', flexDirection: 'column', overflow: 'hidden' },
        body: {
          display: 'flex',
          flex: 1,
          flexDirection: 'column',
          minHeight: 0,
          overflow: 'hidden',
        },
      }}
    >
      {group ? (
        <Stack gap="md" className="min-h-0 flex-1">
          <Group justify="space-between" align="flex-start">
            <div>
              <Group gap="xs">
                <Title order={3}>{group.name}</Title>
                <Badge
                  size="xs"
                  variant="default"
                  color={group.type === 'SYSTEM' ? 'gray' : 'blue'}
                >
                  {group.type === 'SYSTEM' ? '系统群组' : '自定义群组'}
                </Badge>
              </Group>
              <Text size="sm" mt={4}>
                {group.description || '暂无描述'}
              </Text>
            </div>
            <Group gap={4}>
              {canManage && group.systemKey !== 'administrators' ? (
                <ActionIcon variant="default" color="gray" aria-label="编辑群组" onClick={onEdit}>
                  <IconPencil size={17} />
                </ActionIcon>
              ) : null}
              {canManage && group.type === 'CUSTOM' ? (
                <ActionIcon variant="default" color="red" aria-label="删除群组" onClick={onDelete}>
                  <IconTrash size={17} />
                </ActionIcon>
              ) : null}
            </Group>
          </Group>
          {group.systemKey === 'guests' ? (
            <Alert color="gray" variant="default">
              Guests 是匿名访问公开资源的虚拟群组，不对应实际用户成员。匿名公开访问尚未启用。
            </Alert>
          ) : null}
          <Tabs value={tab} onChange={setTab} className="flex min-h-0 flex-1 flex-col">
            <Tabs.List className="shrink-0">
              <Tabs.Tab value="members" leftSection={<IconUsers size={15} />}>
                成员（{group.members.length}）
              </Tabs.Tab>
              <Tabs.Tab value="permissions" leftSection={<IconKey size={15} />}>
                权限（{group.permissions.length}）
              </Tabs.Tab>
            </Tabs.List>
            {tab === 'members' ? memberConflict : permissionConflict}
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
            <Tabs.Panel
              value="permissions"
              pt="md"
              style={
                tab === 'permissions'
                  ? { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }
                  : undefined
              }
            >
              {group.systemKey === 'administrators' ? (
                <Alert color="gray" variant="default" mb="md">
                  Administrators 始终拥有全部系统权限及应用功能权限点，该集合不可编辑。
                </Alert>
              ) : null}
              <Stack gap="sm" className="min-h-0 flex-1">
                <Group gap="sm" align="flex-end">
                  <TextInput
                    className="flex-1"
                    size="xs"
                    leftSection={<IconSearch size={14} />}
                    placeholder="搜索权限点名称、标识或模块…"
                    aria-label="搜索权限点"
                    value={search}
                    onChange={(event) => setSearch(event.currentTarget.value)}
                  />
                  <Text size="xs" pb={5} className="whitespace-nowrap">
                    已选 {permissionIds.length} 项
                  </Text>
                  {permissionsEditable ? (
                    <Button.Group>
                      <Button
                        size="xs"
                        variant="default"
                        onClick={() =>
                          setPermissionIds((current) => [...new Set([...current, ...visibleIds])])
                        }
                      >
                        全选当前
                      </Button>
                      <Button size="xs" variant="default" onClick={() => setPermissionIds([])}>
                        清空
                      </Button>
                    </Button.Group>
                  ) : null}
                </Group>

                <ScrollArea
                  type="always"
                  offsetScrollbars
                  className="min-h-0 flex-1"
                  aria-label="应用权限点列表"
                >
                  {filteredGroups.length === 0 ? (
                    <Text size="sm" py="lg">
                      没有匹配的权限点。
                    </Text>
                  ) : (
                    <Accordion
                      multiple
                      variant="separated"
                      value={openedApps}
                      onChange={setOpenedApps}
                    >
                      {filteredGroups.map((app) => {
                        const totalInApp = app.modules.reduce(
                          (total, module) => total + module.items.length,
                          0,
                        );
                        const selectedInApp = app.modules.reduce(
                          (total, module) =>
                            total +
                            module.items.filter((item) => permissionIds.includes(item.id)).length,
                          0,
                        );
                        return (
                          <Accordion.Item key={app.key} value={app.key}>
                            <Accordion.Control px="sm">
                              <Group gap="xs" wrap="nowrap">
                                <ThemeIcon size={26} variant="default">
                                  {app.builtin ? (
                                    <IconShieldLock size={14} />
                                  ) : (
                                    <IconApps size={14} />
                                  )}
                                </ThemeIcon>
                                <div className="min-w-0 flex-1">
                                  <Group gap="xs" wrap="nowrap">
                                    <Text size="sm" fw={600} truncate>
                                      {app.name}
                                    </Text>
                                    <Text size="xs" ff="monospace" truncate>
                                      {app.slug}
                                    </Text>
                                    {app.builtin ? (
                                      <Badge size="xs" variant="default">
                                        内置
                                      </Badge>
                                    ) : null}
                                  </Group>
                                </div>
                                <Text size="xs" className="whitespace-nowrap">
                                  {selectedInApp} / {totalInApp}
                                </Text>
                              </Group>
                            </Accordion.Control>
                            <Accordion.Panel>
                              <Stack gap="md">
                                {app.modules.map((module) => {
                                  const moduleIds = module.items.map((item) => item.id);
                                  const selectedInModule = moduleIds.filter((id) =>
                                    permissionIds.includes(id),
                                  ).length;
                                  const allSelected = selectedInModule === moduleIds.length;
                                  const someSelected =
                                    selectedInModule > 0 && selectedInModule < moduleIds.length;
                                  return (
                                    <div key={module.key}>
                                      <Group justify="space-between" mb="xs" gap="sm">
                                        <Checkbox
                                          checked={allSelected}
                                          indeterminate={someSelected}
                                          disabled={!permissionsEditable}
                                          onChange={(event) =>
                                            toggleModule(module.items, event.currentTarget.checked)
                                          }
                                          label={
                                            <Text span size="sm" fw={600}>
                                              {module.label}
                                            </Text>
                                          }
                                        />
                                        <Text size="xs">
                                          {selectedInModule} / {module.items.length}
                                        </Text>
                                      </Group>
                                      <div className="grid gap-x-4 gap-y-2 md:grid-cols-2">
                                        {module.items.map((permission) => (
                                          <Checkbox
                                            key={permission.id}
                                            checked={permissionIds.includes(permission.id)}
                                            onChange={(event) =>
                                              togglePermission(
                                                permission.id,
                                                event.currentTarget.checked,
                                              )
                                            }
                                            disabled={!permissionsEditable}
                                            label={
                                              <div>
                                                <Text span size="sm">
                                                  {permission.name}
                                                </Text>
                                                <Text span size="xs" ff="monospace" ml={8}>
                                                  {permission.id}
                                                </Text>
                                                <Text size="xs">{permission.description}</Text>
                                              </div>
                                            }
                                          />
                                        ))}
                                      </div>
                                    </div>
                                  );
                                })}
                              </Stack>
                            </Accordion.Panel>
                          </Accordion.Item>
                        );
                      })}
                    </Accordion>
                  )}
                </ScrollArea>
              </Stack>
              {permissionsEditable ? (
                <Group justify="flex-end" mt="md" className="shrink-0 border-t pt-3">
                  <Button
                    disabled={!!permissionConflict || !permissionsChanged}
                    loading={savingPermissions}
                    onClick={() => onSavePermissions()}
                  >
                    保存权限
                  </Button>
                </Group>
              ) : null}
            </Tabs.Panel>
          </Tabs>
          {isMember ? <Text size="xs">你属于此群组。</Text> : null}
        </Stack>
      ) : null}
    </Drawer>
  );
}
