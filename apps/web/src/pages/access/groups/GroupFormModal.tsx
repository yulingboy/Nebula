import { Button, ColorInput, Group, Modal, Stack, Text, TextInput, Textarea } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage } from '@workspace/api-client';
import { createGroup, updateGroup } from '@/api';
import type { GroupDetail } from '@/lib/types';

type GroupForm = { name: string; description: string; color: string };

export function GroupFormModal({
  editingGroup,
  onClose,
  onSaved,
}: {
  editingGroup: GroupDetail | null;
  onClose: () => void;
  onSaved: (group: GroupDetail) => void;
}) {
  const queryClient = useQueryClient();
  const form = useForm<GroupForm>({
    initialValues: {
      name: editingGroup?.name ?? '',
      description: editingGroup?.description ?? '',
      color: editingGroup?.color ?? '#ED4B50',
    },
    validate: {
      name: (value) => (value.trim().length >= 2 ? null : '群组名称至少需要 2 个字符'),
      color: (value) => (/^#[0-9a-fA-F]{6}$/.test(value) ? null : '颜色格式应为 #RRGGBB'),
    },
  });
  const saveGroup = useMutation({
    mutationFn: (values: GroupForm) => {
      const payload = {
        ...(editingGroup?.type === 'CUSTOM' ? { name: values.name.trim() } : {}),
        description: values.description.trim(),
        color: values.color,
      };
      return editingGroup
        ? updateGroup(editingGroup.id, payload)
        : createGroup({ ...payload, name: values.name.trim() });
    },
    onSuccess: async (group) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['groups'] }),
        queryClient.invalidateQueries({ queryKey: ['me'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['group-options'] }),
      ]);
      notifications.show({
        title: editingGroup ? '群组已更新' : '群组已创建',
        message: '操作已完成',
        color: 'green',
      });
      onSaved(group);
    },
    onError: (error) =>
      notifications.show({ title: '保存失败', message: getErrorMessage(error), color: 'red' }),
  });

  return (
    <Modal opened onClose={onClose} title={editingGroup ? '编辑群组' : '新建群组'} centered>
      <form onSubmit={form.onSubmit((values) => saveGroup.mutate(values))}>
        <Stack>
          <TextInput
            label="群组名称"
            placeholder="例如：运维团队"
            required
            disabled={editingGroup?.type === 'SYSTEM'}
            {...form.getInputProps('name')}
          />
          {editingGroup?.type === 'SYSTEM' ? (
            <Text size="xs" c="dimmed">
              系统群组名称不可修改。
            </Text>
          ) : null}
          <Textarea label="描述" minRows={2} {...form.getInputProps('description')} />
          <ColorInput
            label="颜色"
            format="hex"
            swatches={['#ED4B50', '#228BE6', '#12B886', '#F08C00', '#7950F2', '#868E96']}
            {...form.getInputProps('color')}
          />
          <Group justify="flex-end" mt="sm">
            <Button variant="subtle" color="gray" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" loading={saveGroup.isPending}>
              {editingGroup ? '保存修改' : '创建群组'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
