import { useState } from 'react';
import { keys } from '@/app/query-keys';
import { useRemoteOptions } from '@/hooks/use-remote-options';
import { invalidateApps } from '@/app/query-client';
import { Button, Group, Modal, Select, Stack, TextInput, Textarea } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCan } from '@/hooks/use-me';
import { createApp, listIcons, updateApp } from '@/api';
import type { AppItem, CategoryItem } from '@/types';

type AppFormValues = {
  name: string;
  slug: string;
  url: string;
  description: string;
  categoryId: string | null;
  iconId: string | null;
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
  const can = useCan();
  const readIcons = can('icon:read');
  const [opened, setOpened] = useState(false);
  const icons = useRemoteOptions(keys.icons, readIcons && opened, listIcons);
  const [selectedIcon, setSelectedIcon] = useState(
    editing?.iconId ? { value: editing.iconId, label: editing.iconName ?? '当前图标' } : null,
  );
  const choices = new Map(
    icons.items.map((asset) => [asset.id, { value: asset.id, label: asset.originalName }]),
  );
  if (selectedIcon) choices.set(selectedIcon.value, selectedIcon);
  const form = useForm<AppFormValues>({
    initialValues: {
      iconId: editing?.iconId ?? null,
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
        ...(readIcons && values.iconId !== (editing?.iconId ?? null)
          ? { iconId: values.iconId }
          : {}),
      };
      return editing ? updateApp(editing.id, payload) : createApp(payload);
    },
    onSuccess: async () => {
      await invalidateApps(queryClient);
      notifications.show({
        title: editing ? '应用已更新' : '应用已创建',
        message: editing ? '修改已保存' : '现在可以在仪表盘快捷入口中看到它',
        color: 'green',
      });
      onSaved();
    },
  });

  return (
    <Modal
      opened
      onClose={onClose}
      title={<strong>{editing ? '编辑应用' : '新建应用'}</strong>}
      centered
      size="lg"
    >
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
            description="以字母开头，可用小写字母、数字和连字符"
            required
            {...form.getInputProps('slug')}
          />
          <TextInput
            label="访问地址"
            placeholder="https://service.example.com"
            description="使用 HTTP 或 HTTPS 地址，在工作区内打开"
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
          {readIcons && (
            <Select
              label="应用图标"
              searchable
              clearable
              placeholder="使用默认图标"
              nothingFoundMessage="没有可选图标，请先在图标管理中上传"
              {...icons.options}
              onDropdownOpen={() => setOpened(true)}
              onDropdownClose={() => {
                setOpened(false);
                icons.reset();
              }}
              error={icons.query.isError ? '无法读取图标，请重新打开列表重试' : undefined}
              data={[...choices.values()]}
              leftSection={
                form.values.iconId ? (
                  <img
                    className="rounded bg-gray-400 object-contain"
                    alt=""
                    width={20}
                    height={20}
                    src={`/api/v1/icons/${form.values.iconId}/content`}
                  />
                ) : undefined
              }
              renderOption={({ option }) => (
                <Group gap="xs" wrap="nowrap">
                  <img
                    className="rounded bg-gray-400 object-contain"
                    loading="lazy"
                    width={24}
                    height={24}
                    src={`/api/v1/icons/${option.value}/content`}
                    alt=""
                  />
                  {option.label}
                </Group>
              )}
              {...form.getInputProps('iconId')}
              onChange={(id, option) => {
                form.setFieldValue('iconId', id);
                setSelectedIcon(option);
              }}
            />
          )}
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>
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
