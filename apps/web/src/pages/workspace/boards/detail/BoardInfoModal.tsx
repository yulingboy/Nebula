import { Button, Group, Modal, Select, Stack, Text, TextInput, Textarea } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api-client';
import type { BoardDetail } from '@/lib/types';

export function BoardInfoModal({
  board,
  onClose,
  onSaved,
}: {
  board: BoardDetail;
  onClose: () => void;
  onSaved: (updated: BoardDetail) => void;
}) {
  const queryClient = useQueryClient();
  const form = useForm({
    initialValues: {
      name: board.name,
      description: board.description ?? '',
      visibility: board.visibility,
    },
    validate: { name: (value) => (value.trim() ? null : '请输入看板名称') },
  });
  const mutation = useMutation({
    mutationFn: (values: { name: string; description: string; visibility: string }) =>
      api.patch<BoardDetail>(`/boards/${board.id}`, {
        name: values.name.trim(),
        description: values.description.trim(),
        visibility: values.visibility,
      }),
    onSuccess: async (updated) => {
      await queryClient.invalidateQueries({ queryKey: ['boards'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      notifications.show({ title: '看板信息已更新', message: '操作已完成', color: 'green' });
      onSaved(updated);
    },
    onError: (error) =>
      notifications.show({ title: '保存失败', message: getErrorMessage(error), color: 'red' }),
  });

  return (
    <Modal opened onClose={onClose} title="看板信息" centered>
      <form onSubmit={form.onSubmit((values) => mutation.mutate(values))}>
        <Stack>
          <TextInput label="名称" required {...form.getInputProps('name')} />
          <Textarea label="描述" minRows={2} {...form.getInputProps('description')} />
          <Select
            label="可见范围"
            description="公开看板对全部登录用户只读；私有看板仅所有者与获授权群组可见。"
            data={[
              { value: 'PRIVATE', label: '私有（推荐）' },
              { value: 'PUBLIC', label: '公开（登录用户只读）' },
            ]}
            disabled={!board.canManage}
            {...form.getInputProps('visibility')}
          />
          <Text size="xs" c="dimmed">
            slug：{board.slug} · revision：{board.revision}
          </Text>
          <Group justify="flex-end" mt="sm">
            <Button variant="subtle" color="gray" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              保存信息
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
