import { useMemo, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Paper,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { IconApps, IconEdit, IconPlus, IconTrash } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { deleteAppPermissionPoint } from '@/api';
import { EmptyState } from '@/components/common/ui';
import { useCan } from '@/hooks/use-me';
import type { AppItem, PermissionDefinitionDto } from '@/types';
import { AppPermissionPointFormModal } from './AppPermissionPointFormModal';

interface ModuleGroup {
  module: string;
  items: PermissionDefinitionDto[];
}
interface AppGroup {
  appId: string;
  appName: string;
  appSlug: string;
  modules: ModuleGroup[];
  count: number;
}

export function AppPermissionPointsTab({
  items,
  apps,
}: {
  items: PermissionDefinitionDto[];
  apps: AppItem[];
}) {
  const can = useCan();
  const queryClient = useQueryClient();
  const canManage = can('group:assign-permissions');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PermissionDefinitionDto | null>(null);

  const visibleItems = items.filter((item) => item.source === 'APP');
  const appGroups = useMemo<AppGroup[]>(() => {
    const groups = new Map<string, AppGroup>();
    for (const item of items) {
      if (item.source !== 'APP' || !item.appId || !item.module || !item.appName) continue;
      let group = groups.get(item.appId);
      if (!group) {
        group = {
          appId: item.appId,
          appName: item.appName,
          appSlug: item.appSlug ?? '',
          modules: [],
          count: 0,
        };
        groups.set(item.appId, group);
      }
      let moduleGroup = group.modules.find((entry) => entry.module === item.module);
      if (!moduleGroup) {
        moduleGroup = { module: item.module, items: [] };
        group.modules.push(moduleGroup);
      }
      moduleGroup.items.push(item);
      group.count += 1;
    }
    for (const group of groups.values()) {
      group.modules.sort((a, b) => a.module.localeCompare(b.module));
    }
    return [...groups.values()].sort((a, b) => a.appName.localeCompare(b.appName, 'zh-CN'));
  }, [items]);

  const remove = useMutation({
    mutationFn: (item: PermissionDefinitionDto) => deleteAppPermissionPoint(item.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['permissions'] });
      await queryClient.invalidateQueries({ queryKey: ['groups'] });
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      notifications.show({
        title: '权限点已删除',
        message: '相关群组的该权限授权已同步移除',
        color: 'green',
      });
    },
  });

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (item: PermissionDefinitionDto) => {
    setEditing(item);
    setFormOpen(true);
  };
  const confirmDelete = (item: PermissionDefinitionDto) => {
    modals.openConfirmModal({
      title: '删除应用权限点',
      centered: true,
      children: (
        <Text size="sm">
          删除「{item.name}」后，所有群组中的该权限授权也会同步移除。此操作不可撤销。
        </Text>
      ),
      labels: { confirm: '删除权限点', cancel: '取消' },
      confirmProps: { color: 'red' },
      onConfirm: () => remove.mutate(item),
    });
  };

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-start">
        <div>
          <Title order={3}>应用功能权限点</Title>
          <Text size="sm" mt={4}>
            按「应用 / 模块 / 权限点」维护功能权限；权限标识由应用英文名称自动生成。
          </Text>
        </div>
        {canManage ? (
          <Button leftSection={<IconPlus size={15} />} onClick={openCreate}>
            新增权限点
          </Button>
        ) : null}
      </Group>

      {visibleItems.length === 0 ? (
        <EmptyState
          icon={<IconApps size={22} />}
          title="还没有应用功能权限点"
          description="为应用添加模块和权限点后，会在群组授权中显示为可分配的权限。"
        />
      ) : (
        appGroups.map((group) => (
          <Paper key={group.appId} p="lg">
            <Group justify="space-between" gap="xs" mb="md">
              <Group gap="xs">
                <ThemeIcon size={30} variant="default">
                  <IconApps size={16} />
                </ThemeIcon>
                <div>
                  <Text fw={600}>{group.appName}</Text>
                  <Text size="xs" ff="monospace">
                    {group.appSlug}
                  </Text>
                </div>
              </Group>
              <Badge size="xs" variant="default" color="gray">
                {group.count} 个权限点
              </Badge>
            </Group>
            <Stack gap="md">
              {group.modules.map((moduleGroup) => (
                <div key={moduleGroup.module}>
                  <Group gap="xs" mb={6}>
                    <Text size="sm" fw={600} ff="monospace">
                      {moduleGroup.module}
                    </Text>
                    <Text size="xs">{moduleGroup.items.length} 个权限点</Text>
                  </Group>
                  <div className="grid gap-2 md:grid-cols-2">
                    {moduleGroup.items.map((item) => (
                      <Paper key={item.id} p="sm" withBorder>
                        <Group justify="space-between" align="flex-start" wrap="nowrap">
                          <div className="min-w-0">
                            <Text size="sm" fw={600}>
                              {item.name}
                            </Text>
                            <Text size="xs" ff="monospace">
                              {item.id}
                            </Text>
                            {item.description ? (
                              <Text size="xs" mt={4}>
                                {item.description}
                              </Text>
                            ) : null}
                          </div>
                          {canManage ? (
                            <Group gap={2} wrap="nowrap">
                              <ActionIcon
                                size="sm"
                                variant="transparent"
                                aria-label={`编辑权限点 ${item.name}`}
                                onClick={() => openEdit(item)}
                              >
                                <IconEdit size={15} />
                              </ActionIcon>
                              <ActionIcon
                                size="sm"
                                variant="transparent"
                                color="red"
                                aria-label={`删除权限点 ${item.name}`}
                                onClick={() => confirmDelete(item)}
                              >
                                <IconTrash size={15} />
                              </ActionIcon>
                            </Group>
                          ) : null}
                        </Group>
                      </Paper>
                    ))}
                  </div>
                </div>
              ))}
            </Stack>
          </Paper>
        ))
      )}

      {formOpen ? (
        <AppPermissionPointFormModal
          editing={editing}
          apps={apps}
          onClose={() => setFormOpen(false)}
          onSaved={() => {
            setFormOpen(false);
            setEditing(null);
          }}
        />
      ) : null}
    </Stack>
  );
}
