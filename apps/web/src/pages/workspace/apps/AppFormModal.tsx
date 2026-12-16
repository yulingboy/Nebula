import { Button, Group, Modal, Select, Stack, TextInput, Textarea, Text } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api-client';
import type { AppItem, CategoryItem } from '@/lib/types';

type AppFormValues = {
  name: string;
  url: string;
  description: string;
  categoryId: string | null;
};

export function AppFormModal({
  editing,
  categories,
  defaultCategoryId,
  onClose,
  onSaved,
}: {
  editing: AppItem | null;
  categories: CategoryItem[];
  defaultCategoryId: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const form = useForm<AppFormValues>({
    initialValues: {
      name: editing?.name ?? '',
      url: editing?.url ?? '',
      description: editing?.description ?? '',
      categoryId: editing?.categoryId ?? defaultCategoryId,
    },
    validate: {
      name: (value) => (value.trim().length >= 1 ? null : '请输入应用名称'),
      url: (value) => {
        try {
          const parsed = new URL(value);
          return parsed.protocol === 'http:' || parsed.protocol === 'https:'
            ? null
            : '仅支持 http/https 地址';
        } catch {
          return '请输入完整 URL，例如 https://example.com';
        }
      },
    },
  });
  const saveApp = useMutation({
    mutationFn: (values: AppFormValues) => {
      const payload = {
        name: values.name.trim(),
        url: values.url.trim(),
        description: values.description.trim() || undefined,
        categoryId: values.categoryId ?? undefined,
      };
      return editing
        ? api.patch<AppItem>(`/apps/${editing.id}`, payload)
        : api.post<AppItem>('/apps', payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['apps'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      notifications.show({
        title: editing ? '应用已更新' : '应用已创建',
        message: editing ? '修改已保存' : '现在可以在仪表盘和看板中引用它',
        color: 'green',
      });
      onSaved();
    },
    onError: (error) =>
      notifications.show({ title: '保存失败', message: getErrorMessage(error), color: 'red' }),
  });

  return (
    <Modal opened onClose={onClose} title={editing ? '编辑应用' : '新建应用'} centered size="lg">
      <form onSubmit={form.onSubmit((values) => saveApp.mutate(values))}>
        <Stack>
          <TextInput
            label="应用名称"
            placeholder="例如：Portainer"
            required
            {...form.getInputProps('name')}
          />
          <TextInput
            label="访问地址"
            placeholder="https://service.example.com"
            description="仅支持 http/https 协议，会在新标签页打开"
            required
            {...form.getInputProps('url')}
          />
          <Textarea
            label="描述"
            placeholder="这个应用是做什么的？"
            minRows={2}
            {...form.getInputProps('description')}
          />
          <Select
            label="分类"
            placeholder="未分类"
            data={categories.map((category) => ({ value: category.id, label: category.name }))}
            clearable
            {...form.getInputProps('categoryId')}
          />
          {editing ? (
            <Text size="xs" c="dimmed">
              该应用当前被 {editing.widgetUsageCount} 个组件引用。
            </Text>
          ) : null}
          <Group justify="flex-end" mt="sm">
            <Button variant="subtle" color="gray" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" loading={saveApp.isPending}>
              {editing ? '保存修改' : '创建应用'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
