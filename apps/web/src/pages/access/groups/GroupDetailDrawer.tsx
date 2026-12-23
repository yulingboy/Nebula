import { ActionIcon, Alert, Badge, Drawer, Group, Stack, Tabs, Text, Title } from '@mantine/core';
import { IconKey, IconPencil, IconTrash, IconUsers } from '@tabler/icons-react';
import type { GroupDetail } from '@/types';

import type { ReactNode } from 'react';

interface GroupDetailDrawerProps {
  group: GroupDetail;
  children: ReactNode;
  tab: string | null;
  setTab: (value: string | null) => void;
  isMember: boolean;
  canManage: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function GroupDetailDrawer(props: GroupDetailDrawerProps) {
  const { group, tab, setTab, canManage, isMember, children, onEdit, onDelete, onClose } = props;
  return (
    <Drawer
      opened
      onClose={onClose}
      position="right"
      size={780}
      title={`群组详情：${group.name}`}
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
      <Stack gap="md" className="min-h-0 flex-1">
        <Group justify="space-between" align="flex-start">
          <div>
            <Group gap="xs">
              <Title order={3}>{group.name}</Title>
              <Badge size="xs" variant="default" color={group.type === 'SYSTEM' ? 'gray' : 'blue'}>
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
          {children}
        </Tabs>
        {isMember ? <Text size="xs">你属于此群组。</Text> : null}
      </Stack>
    </Drawer>
  );
}
