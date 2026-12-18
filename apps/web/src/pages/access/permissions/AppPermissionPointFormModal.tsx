import { Button, Group, Modal, Select, Stack, Text, TextInput, Textarea } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FRAMEWORK_APP_KEY } from '@workspace/contracts';
import { createAppPermissionPoint, updateAppPermissionPoint } from '@/api';
import type { AppItem, PermissionDefinitionDto } from '@/types';

type AppPermissionPointValues = {
  appId: string;
  module: string;
  permission: string;
  name: string;
  description: string;
};

export function AppPermissionPointFormModal({
  editing,
  apps,
  defaultAppId,
  onClose,
  onSaved,
}: {
  editing: PermissionDefinitionDto | null;
  apps: AppItem[];
  defaultAppId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const isEditing = Boolean(editing);
  const form = useForm<AppPermissionPointValues>({
    initialValues: {
      appId: editing?.appId ?? defaultAppId ?? '',
      module: editing?.module ?? '',
      permission: editing?.permission ?? '',
      name: editing?.name ?? '',
      description: editing?.description ?? '',
    },
    validate: {
      appId: (value) => (value ? null : '请选择所属应用'),
      module: (value) => {
        const part = value.trim().toLowerCase();
        return /^[a-z][a-z0-9-]*$/.test(part) && part.length <= 30
          ? null
          : '只能包含小写字母、数字和连字符，以字母开头，最多 30 个字符';
      },
      permission: (value) => {
        const part = value.trim().toLowerCase();
        return /^[a-z][a-z0-9-]*$/.test(part) && part.length <= 30
          ? null
          : '只能包含小写字母、数字和连字符，以字母开头，最多 30 个字符';
      },
      name: (value) => {
        const name = value.trim();
        return name.length >= 1 && name.length <= 60 ? null : '请输入 1–60 个字符的名称';
      },
    },
  });

  const selectedSlug =
    form.values.appId === FRAMEWORK_APP_KEY
      ? 'framework'
      : apps.find((app) => app.id === form.values.appId)?.slug;
  const code =
    isEditing || !selectedSlug
      ? (editing?.id ?? '')
      : `${selectedSlug}:${form.values.module.trim().toLowerCase()}:${form.values.permission.trim().toLowerCase()}`;
  const appOptions = [
    { value: FRAMEWORK_APP_KEY, label: '框架 · framework' },
    ...apps.map((app) => ({ value: app.id, label: `${app.name} · ${app.slug}` })),
  ];

  const save = useMutation({
    mutationFn: (values: AppPermissionPointValues) => {
      const payload = {
        name: values.name.trim(),
        description: values.description.trim(),
      };
      if (editing) return updateAppPermissionPoint(editing.id, payload);
      return createAppPermissionPoint({
        appId: values.appId,
        module: values.module.trim().toLowerCase(),
        permission: values.permission.trim().toLowerCase(),
        ...payload,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['permissions'] });
      await queryClient.invalidateQueries({ queryKey: ['groups'] });
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      notifications.show({
        title: editing ? '权限点已更新' : '权限点已创建',
        message: '已同步到权限目录，Administrators 自动拥有新权限点',
        color: 'green',
      });
      onSaved();
    },
  });

  return (
    <Modal
      opened
      onClose={onClose}
      title={isEditing ? '编辑应用权限点' : '新增应用权限点'}
      centered
      size="lg"
    >
      <form onSubmit={form.onSubmit((values) => save.mutate(values))}>
        <Stack>
          <Select
            label="所属应用"
            placeholder="选择应用"
            data={appOptions}
            disabled={isEditing}
            required
            {...form.getInputProps('appId')}
          />
          <Group grow align="flex-start">
            <TextInput
              label="模块"
              placeholder="例如 board"
              description="应用内的功能模块，创建后不可修改"
              disabled={isEditing}
              required
              {...form.getInputProps('module')}
            />
            <TextInput
              label="权限点标识"
              placeholder="例如 view"
              description="模块内的权限点，创建后不可修改"
              disabled={isEditing}
              required
              {...form.getInputProps('permission')}
            />
          </Group>
          <Text size="xs" ff="monospace">
            权限标识：{code || '选择应用并填写模块、权限点后自动生成'}
          </Text>
          <TextInput
            label="显示名称"
            placeholder="例如：查看任务看板"
            required
            {...form.getInputProps('name')}
          />
          <Textarea
            label="说明"
            placeholder="这个权限点允许用户执行什么操作？"
            minRows={2}
            {...form.getInputProps('description')}
          />
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" loading={save.isPending}>
              {isEditing ? '保存修改' : '创建权限点'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
