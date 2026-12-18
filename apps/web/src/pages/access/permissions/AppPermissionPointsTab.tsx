import { useMemo, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Paper,
  Stack,
  Table,
  Text,
  ThemeIcon,
} from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { IconApps, IconEdit, IconPlus, IconShieldLock, IconTrash } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FRAMEWORK_APP_KEY } from '@workspace/contracts';
import { deleteAppPermissionPoint } from '@/api';
import { EmptyState, TableRegion } from '@/components/common/ui';
import { useCan } from '@/hooks/use-me';
import type { AppItem, PermissionDefinitionDto } from '@/types';
import { AppPermissionPointFormModal } from './AppPermissionPointFormModal';

interface AppEntry {
  id: string;
  name: string;
  slug: string;
  builtin: boolean;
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
  const [selectedAppId, setSelectedAppId] = useState<string>(FRAMEWORK_APP_KEY);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PermissionDefinitionDto | null>(null);

  const systemItems = useMemo(() => items.filter((item) => item.source !== 'APP'), [items]);
  const appItems = useMemo(
    () => items.filter((item) => item.source === 'APP' && item.appId),
    [items],
  );
  const frameworkCustomItems = useMemo(
    () => appItems.filter((item) => item.appId === FRAMEWORK_APP_KEY),
    [appItems],
  );

  const appEntries: AppEntry[] = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of appItems) {
      if (item.appId) counts.set(item.appId, (counts.get(item.appId) ?? 0) + 1);
    }
    return [
      {
        id: FRAMEWORK_APP_KEY,
        name: '框架',
        slug: 'framework',
        builtin: true,
        count: systemItems.length + frameworkCustomItems.length,
      },
      ...apps.map((app) => ({
        id: app.id,
        name: app.name,
        slug: app.slug,
        builtin: false,
        count: counts.get(app.id) ?? 0,
      })),
    ];
  }, [apps, appItems, frameworkCustomItems, systemItems]);

  const selectedApp = appEntries.find((entry) => entry.id === selectedAppId) ?? appEntries[0]!;
  const isFramework = selectedApp.builtin;
  const rows = isFramework
    ? [...systemItems, ...frameworkCustomItems]
    : appItems.filter((item) => item.appId === selectedApp.id);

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
    <div className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-4 xl:grid-cols-[260px_minmax(0,1fr)] xl:grid-rows-1">
      <Paper p="md" className="flex max-h-[220px] min-h-0 flex-col overflow-hidden xl:max-h-none">
        <Text size="sm" fw={600} mb="xs">
          APP 列表
        </Text>
        <Text size="xs" mb="sm">
          选择应用查看或管理它的功能权限点。
        </Text>
        <Stack gap={4} className="min-h-0 flex-1 overflow-y-auto">
          {appEntries.map((entry) => {
            const active = entry.id === selectedApp.id;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => setSelectedAppId(entry.id)}
                aria-pressed={active}
                className={`flex w-full items-center gap-2 rounded-md border px-2 py-2 text-left text-sm transition-colors ${
                  active
                    ? 'border-[var(--mantine-primary-color-filled)] bg-[var(--mantine-primary-color-light)]'
                    : 'border-transparent hover:bg-[var(--mantine-color-default-hover)]'
                }`}
              >
                <ThemeIcon size={28} variant={active ? 'filled' : 'default'} color="brand">
                  {entry.builtin ? <IconShieldLock size={15} /> : <IconApps size={15} />}
                </ThemeIcon>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1">
                    <Text span size="sm" fw={600} truncate>
                      {entry.name}
                    </Text>
                    {entry.builtin ? (
                      <Badge size="xs" variant="default">
                        内置
                      </Badge>
                    ) : null}
                  </span>
                  <Text size="xs" ff="monospace" truncate>
                    {entry.slug}
                  </Text>
                </span>
                <Badge size="xs" variant="default">
                  {entry.count}
                </Badge>
              </button>
            );
          })}
        </Stack>
      </Paper>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <Group justify="space-between" align="flex-start" mb="md" gap="sm" className="shrink-0">
          <div>
            <Group gap="xs" align="center">
              <Text size="lg" fw={700}>
                {selectedApp.name}
              </Text>
              <Text size="xs" ff="monospace">
                {isFramework ? 'framework' : selectedApp.slug}
              </Text>
              {isFramework ? (
                <Badge size="xs" variant="default">
                  内置应用 · 不可删除
                </Badge>
              ) : null}
            </Group>
            <Text size="xs" mt={4}>
              {isFramework
                ? '内置系统权限随框架版本维护；也可以新增、编辑或删除框架的自定义权限点。'
                : '管理该应用的模块、权限点名称与说明。'}
            </Text>
          </div>
          {canManage ? (
            <Button leftSection={<IconPlus size={15} />} onClick={openCreate}>
              新增权限点
            </Button>
          ) : null}
        </Group>

        {rows.length === 0 ? (
          <div className="flex min-h-0 flex-1 flex-col justify-center">
            <EmptyState
              icon={<IconApps size={22} />}
              title="该应用还没有功能权限点"
              description="点击「新增权限点」，按模块定义这个应用提供给用户的功能权限。"
              action={
                canManage ? (
                  <Button leftSection={<IconPlus size={15} />} onClick={openCreate}>
                    新增权限点
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <TableRegion className="min-h-0 flex-1">
            <Table miw={680} verticalSpacing="sm" horizontalSpacing="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>模块</Table.Th>
                  <Table.Th>权限点</Table.Th>
                  <Table.Th>权限标识</Table.Th>
                  <Table.Th>说明</Table.Th>
                  {canManage ? <Table.Th>操作</Table.Th> : null}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {rows.map((item) => (
                  <Table.Tr key={item.id}>
                    <Table.Td>
                      <Badge size="sm" variant="default">
                        {item.module || item.group}
                      </Badge>
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm" fw={600}>
                        {item.name}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <Text size="xs" ff="monospace">
                        {item.id}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <Text size="xs">{item.description || '—'}</Text>
                    </Table.Td>
                    {canManage ? (
                      <Table.Td>
                        {item.source === 'APP' ? (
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
                        ) : (
                          <Text size="xs">系统内置</Text>
                        )}
                      </Table.Td>
                    ) : null}
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </TableRegion>
        )}
      </div>

      {formOpen ? (
        <AppPermissionPointFormModal
          editing={editing}
          apps={apps}
          defaultAppId={selectedApp.id}
          onClose={() => setFormOpen(false)}
          onSaved={() => {
            setFormOpen(false);
            setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}
