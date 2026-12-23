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
  Alert,
  Badge,
  Button,
  Checkbox,
  Group,
  ScrollArea,
  Stack,
  Tabs,
  Text,
  TextInput,
  ThemeIcon,
} from '@mantine/core';
import { IconApps, IconSearch, IconShieldLock } from '@tabler/icons-react';
import type { GroupDetail, PermissionDefinitionDto } from '@/types';
import type { PermissionAppGroup } from '@/utils/permission-groups';

interface GroupPermissionsPanelProps {
  permissionsChanged: boolean;
  permissionIds: string[];
  setPermissionIds: Dispatch<SetStateAction<string[]>>;
  permissionGroups: PermissionAppGroup[];
  canAssignPermissions: boolean;
  permissionConflict: ReactNode;
  savingPermissions: boolean;
  onSavePermissions: () => void;
}
export function GroupPermissionsPanel({
  group,
  tab,
  permissionsChanged,
  permissionIds,
  setPermissionIds,
  permissionGroups,
  canAssignPermissions,
  permissionConflict,
  savingPermissions,
  onSavePermissions,
}: GroupPermissionsPanelProps & { group: GroupDetail; tab: string | null }) {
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

  const selectedPermissions = useMemo(() => new Set(permissionIds), [permissionIds]);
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
    <Tabs.Panel
      value="permissions"
      pt="md"
      style={
        tab === 'permissions'
          ? { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }
          : undefined
      }
    >
      {permissionConflict}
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
            <Accordion multiple variant="separated" value={openedApps} onChange={setOpenedApps}>
              {filteredGroups.map((app) => {
                const totalInApp = app.modules.reduce(
                  (total, module) => total + module.items.length,
                  0,
                );
                const selectedInApp = app.modules.reduce(
                  (total, module) =>
                    total + module.items.filter((item) => selectedPermissions.has(item.id)).length,
                  0,
                );
                return (
                  <Accordion.Item key={app.key} value={app.key}>
                    <Accordion.Control px="sm">
                      <Group gap="xs" wrap="nowrap">
                        <ThemeIcon size={26} variant="default">
                          {app.builtin ? <IconShieldLock size={14} /> : <IconApps size={14} />}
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
                            selectedPermissions.has(id),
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
                                    checked={selectedPermissions.has(permission.id)}
                                    onChange={(event) =>
                                      togglePermission(permission.id, event.currentTarget.checked)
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
  );
}
