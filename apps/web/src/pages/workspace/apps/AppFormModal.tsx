import { Button, Group, Modal, Select, Stack, TextInput, Textarea } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createApp, updateApp } from '@/api';
import type { AppItem, CategoryItem } from '@/types';

type AppFormValues = {
  name: string;
  slug: string;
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
      slug: editing?.slug ?? '',
      url: editing?.url ?? '',
      description: editing?.description ?? '',
      categoryId: editing?.categoryId ?? defaultCategoryId,
    },
    validate: {
      name: (value) => (value.trim().length >= 1 ? null : '请输入应用名称'),
      slug: (value) => {
        const slug = value.trim().toLowerCase();
        if (slug.length < 2 || slug.length > 48) return '英文标识长度需为 2–48 个字符';
        return /^[a-z][a-z0-9-]+$/.test(slug)
          ? null
          : '只能包含小写字母、数字和连字符，且以字母开头';
      },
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
        slug: values.slug.trim().toLowerCase(),
        url: values.url.trim(),
        description: values.description.trim(),
        categoryId: values.categoryId,
      };
      return editing ? updateApp(editing.id, payload) : createApp(payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['apps'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      notifications.show({
        title: editing ? '应用已更新' : '应用已创建',
        message: editing ? '修改已保存' : '现在可以在仪表盘快捷入口中看到它',
        color: 'green',
      });
      onSaved();
    },
  });

  return (
    <Modal opened onClose={onClose} title={editing ? '编辑应用' : '新建应用'} centered size="lg">
      <form onSubmit={form.onSubmit((values) => saveApp.mutate(values))}>
        <Stack>
          <TextInput
            label="中文名称"
            placeholder="例如：容器管理"
            required
            {...form.getInputProps('name')}
          />
          <TextInput
            label="英文名称"
            placeholder="例如：portainer-prod"
            description="唯一标识，用于工作区路由和子应用匹配；只能包含小写字母、数字和连字符"
            required
            {...form.getInputProps('slug')}
          />
          <TextInput
            label="访问地址"
            placeholder="https://service.example.com"
            description="仅支持 http/https 协议，会作为 iframe 在工作区标签页打开"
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
