import { keys } from '@/app/query-keys';
import { useState } from 'react';
import { Badge, Button, Group, Paper, Text, ThemeIcon } from '@mantine/core';
import { IconHierarchy, IconPlus, IconShieldLock, IconUsers } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  ScrollRegion,
} from '@/components/common/ui';
import { GroupFormModal } from './GroupFormModal';
import { useCan } from '@/hooks/use-me';
import { listGroups } from '@/api';
import type { GroupDetail } from '@/types';
import { GroupEditor } from './GroupEditor';

export function GroupsPage() {
  const can = useCan();
  const [selectedId, selectGroup] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<GroupDetail | null>(null);

  const groupsQuery = useQuery({
    queryKey: keys.groupList,
    queryFn: listGroups,
  });
  const groups = groupsQuery.data?.items ?? [];
  const openCreate = () => {
    setEditingGroup(null);
    setFormOpen(true);
  };
  const openEdit = (group: GroupDetail) => {
    setEditingGroup(group);
    setFormOpen(true);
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

      {selectedId && (
        <GroupEditor
          key={selectedId}
          selectedId={selectedId}
          onClose={() => selectGroup(null)}
          openEdit={openEdit}
        />
      )}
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
