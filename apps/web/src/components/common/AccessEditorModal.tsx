import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Group,
  Modal,
  ScrollArea,
  Select,
  Stack,
  Text,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconInfoCircle } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { api, getErrorMessage } from '@workspace/api-client';
import type { AccessGrantWithGroup, GroupSummary } from '@/lib/types';

type Level = 'VIEW' | 'EDIT' | 'MANAGE';

export function AccessEditorModal({
  opened,
  onClose,
  title,
  resourceName,
  grants,
  onSave,
}: {
  opened: boolean;
  onClose: () => void;
  title: string;
  resourceName: string;
  grants: AccessGrantWithGroup[];
  onSave: (grants: Array<{ groupId: string; level: Level }>) => Promise<unknown>;
}) {
  const [levels, setLevels] = useState<Record<string, Level | null>>({});
  const [saving, setSaving] = useState(false);
  const groupsQuery = useQuery({
    queryKey: ['group-options'],
    queryFn: () => api.get<{ items: GroupSummary[] }>('/groups/options'),
    enabled: opened,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!opened) return;
    setLevels(Object.fromEntries(grants.map((grant) => [grant.groupId, grant.level])));
  }, [opened, grants]);

  const save = async () => {
    setSaving(true);
    try {
      await onSave(
        Object.entries(levels)
          .filter((entry): entry is [string, Level] => entry[1] !== null)
          .map(([groupId, level]) => ({ groupId, level })),
      );
      notifications.show({ title: '授权已更新', message: '资源访问权限立即生效', color: 'green' });
      onClose();
    } catch (error) {
      notifications.show({ title: '保存失败', message: getErrorMessage(error), color: 'red' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal opened={opened} onClose={onClose} title={title} centered size="lg">
      <Stack>
        <Text size="sm">
          为{' '}
          <Text span fw={600}>
            {resourceName}
          </Text>{' '}
          设置群组访问级别。授予和撤销立即生效。
        </Text>
        <Alert variant="light" color="gray" icon={<IconInfoCircle size={17} />}>
          <Text size="xs">
            VIEW：查看；EDIT：可修改内容；MANAGE：可删除并管理共享设置。资源所有者与拥有 manage-all
            权限的管理员始终可管理。
          </Text>
        </Alert>
        {groupsQuery.isPending ? (
          <Text c="dimmed" size="sm">
            正在加载群组…
          </Text>
        ) : groupsQuery.isError ? (
          <Alert color="red">{getErrorMessage(groupsQuery.error)}</Alert>
        ) : (
          <ScrollArea.Autosize mah={360} type="auto" offsetScrollbars>
            <Stack gap="xs">
              {groupsQuery.data.items.map((group) => {
                const level = levels[group.id] ?? null;
                return (
                  <div
                    key={group.id}
                    className="flex items-center gap-3 rounded-md px-2 py-2"
                    style={{ border: '1px solid var(--ws-border)' }}
                  >
                    <Checkbox
                      aria-label={`授权给 ${group.name}`}
                      checked={level !== null}
                      onChange={(event) =>
                        setLevels((current) => ({
                          ...current,
                          [group.id]: event.currentTarget.checked ? 'VIEW' : null,
                        }))
                      }
                    />
                    <div className="min-w-0 flex-1">
                      <Text size="sm" fw={500} truncate>
                        {group.name}
                      </Text>
                      {group.systemKey ? (
                        <Text size="xs" c="dimmed">
                          系统群组
                        </Text>
                      ) : null}
                    </div>
                    <Select
                      size="xs"
                      w={118}
                      aria-label={`${group.name} 的访问级别`}
                      disabled={level === null}
                      value={level ?? 'VIEW'}
                      onChange={(value) =>
                        setLevels((current) => ({
                          ...current,
                          [group.id]: (value as Level | null) ?? null,
                        }))
                      }
                      data={[
                        { value: 'VIEW', label: 'VIEW 只读' },
                        { value: 'EDIT', label: 'EDIT 修改' },
                        { value: 'MANAGE', label: 'MANAGE 管理' },
                      ]}
                    />
                  </div>
                );
              })}
            </Stack>
          </ScrollArea.Autosize>
        )}
        <Group justify="flex-end" mt="sm">
          <Button variant="subtle" color="gray" onClick={onClose}>
            取消
          </Button>
          <Button loading={saving} onClick={() => void save()} disabled={!groupsQuery.data}>
            保存授权
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
