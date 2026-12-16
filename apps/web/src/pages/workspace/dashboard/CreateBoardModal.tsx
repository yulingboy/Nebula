import { Button, Group, Modal, Select, Stack, TextInput, Textarea } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api, getErrorMessage } from '@/lib/api-client';
import type { BoardDetail } from '@/lib/types';

export function CreateBoardModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const form = useForm({
    initialValues: { name: '', description: '', visibility: 'PRIVATE' },
    validate: { name: (value) => (value.trim().length >= 1 ? null : '请输入看板名称') },
  });
  const createBoard = useMutation({
    mutationFn: (values: { name: string; description?: string; visibility: string }) =>
      api.post<BoardDetail>('/boards', values),
    onSuccess: async (board) => {
      await queryClient.invalidateQueries({ queryKey: ['boards'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      notifications.show({
        title: '看板已创建',
        message: '现在可以添加组件并拖拽布局',
        color: 'green',
      });
      await navigate(`/boards/${board.id}`);
    },
    onError: (error) =>
      notifications.show({ title: '创建失败', message: getErrorMessage(error), color: 'red' }),
  });

  return (
    <Modal opened onClose={onClose} title="新建看板" centered>
      <form onSubmit={form.onSubmit((values) => createBoard.mutate(values))}>
        <Stack>
          <TextInput
            label="名称"
            placeholder="例如：运维总览"
            required
            {...form.getInputProps('name')}
          />
          <Textarea
            label="描述"
            placeholder="这个看板用于什么？"
            minRows={2}
            {...form.getInputProps('description')}
          />
          <Select
            label="可见范围"
            description="私有看板只对所有者与获授权群组可见；公开看板对登录用户可读。"
            data={[
              { value: 'PRIVATE', label: '私有（推荐）' },
              { value: 'PUBLIC', label: '公开（登录用户只读）' },
            ]}
            {...form.getInputProps('visibility')}
          />
          <Group justify="flex-end" mt="sm">
            <Button variant="subtle" color="gray" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" loading={createBoard.isPending}>
              创建看板
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
