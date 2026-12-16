import { useEffect } from 'react';
import {
  Button,
  Group,
  Modal,
  Select,
  Stack,
  Switch,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation } from '@tanstack/react-query';
import { getWidgetDefinition } from '@workspace/widgets';
import { api, getErrorMessage } from '@/lib/api-client';
import type { AppItem, WidgetInstanceDto } from '@/lib/types';

export function WidgetConfigModal({
  widget,
  apps,
  onClose,
  onSaved,
}: {
  widget: WidgetInstanceDto;
  apps: AppItem[];
  onClose: () => void;
  onSaved: (updated: WidgetInstanceDto) => void;
}) {
  const definition = getWidgetDefinition(widget.type);
  const form = useForm<Record<string, unknown>>({
    initialValues: {},
  });

  useEffect(() => {
    form.setValues((widget.config ?? {}) as Record<string, unknown>);
    // 仅在切换到另一个组件实例时重置，避免保存期间重复覆盖用户输入。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [widget.id]);

  const mutation = useMutation({
    mutationFn: (config: Record<string, unknown>) =>
      api.patch<WidgetInstanceDto>(`/widgets/${widget.id}`, { config }),
    onSuccess: (updated) => {
      notifications.show({ title: '组件已更新', message: '配置已保存', color: 'green' });
      onSaved(updated);
    },
    onError: (error) =>
      notifications.show({ title: '保存失败', message: getErrorMessage(error), color: 'red' }),
  });

  const submit = form.onSubmit((values) => {
    const config: Record<string, unknown> = { ...values };
    if (widget.type === 'app-link') {
      config.appId = config.appId || undefined;
      config.title =
        typeof config.title === 'string' && config.title.trim() ? config.title.trim() : undefined;
      config.showDescription = Boolean(config.showDescription);
    }
    if (widget.type === 'clock') {
      config.showSeconds = Boolean(config.showSeconds);
      config.format = config.format === '12h' ? '12h' : '24h';
    }
    if (widget.type === 'date') config.showWeekday = Boolean(config.showWeekday);
    if (config.timeZone !== undefined) {
      const zone = typeof config.timeZone === 'string' ? config.timeZone.trim() : '';
      config.timeZone = zone || undefined;
    }
    if (typeof config.title === 'string') config.title = config.title.trim() || undefined;
    mutation.mutate(config);
  });

  return (
    <Modal
      opened
      onClose={onClose}
      title={`配置组件：${definition?.name ?? widget.type}`}
      centered
      size="lg"
    >
      <form onSubmit={submit}>
        <Stack>
          {widget.type === 'app-link' ? (
            <>
              <Select
                label="关联应用"
                description="只能选择你有权访问的应用；应用入口不会被共享给无权用户"
                placeholder="选择应用"
                data={apps.map((app) => ({ value: app.id, label: app.name }))}
                clearable
                searchable
                value={(form.values.appId as string | null | undefined) ?? null}
                onChange={(value) => form.setFieldValue('appId', value ?? undefined)}
              />
              <TextInput
                label="自定义标题"
                placeholder="留空则使用应用名称"
                {...form.getInputProps('title')}
              />
              <Switch
                label="显示应用描述"
                {...form.getInputProps('showDescription', { type: 'checkbox' })}
              />
            </>
          ) : null}
          {widget.type === 'clock' ? (
            <>
              <Select
                label="时间格式"
                data={[
                  { value: '24h', label: '24 小时制' },
                  { value: '12h', label: '12 小时制' },
                ]}
                {...form.getInputProps('format')}
              />
              <Switch label="显示秒" {...form.getInputProps('showSeconds', { type: 'checkbox' })} />
              <TextInput
                label="时区（可选）"
                placeholder="例如 Asia/Shanghai；留空使用浏览器时区"
                {...form.getInputProps('timeZone')}
              />
            </>
          ) : null}
          {widget.type === 'date' ? (
            <>
              <Switch
                label="显示星期"
                {...form.getInputProps('showWeekday', { type: 'checkbox' })}
              />
              <TextInput
                label="时区（可选）"
                placeholder="例如 Asia/Shanghai；留空使用浏览器时区"
                {...form.getInputProps('timeZone')}
              />
            </>
          ) : null}
          {widget.type === 'text' ? (
            <>
              <TextInput
                label="标题（可选）"
                placeholder="显示在内容上方"
                {...form.getInputProps('title')}
              />
              <Textarea label="文本内容" minRows={4} autosize {...form.getInputProps('content')} />
              <Select
                label="对齐方式"
                data={[
                  { value: 'left', label: '左对齐' },
                  { value: 'center', label: '居中' },
                  { value: 'right', label: '右对齐' },
                ]}
                {...form.getInputProps('align')}
              />
            </>
          ) : null}
          {widget.type === 'markdown' ? (
            <>
              <TextInput label="标题（可选）" {...form.getInputProps('title')} />
              <Textarea
                label="Markdown 内容"
                description="原始 HTML 会被忽略，不能注入脚本；支持标题、列表、链接、代码等常用语法。"
                minRows={6}
                autosize
                {...form.getInputProps('content')}
              />
            </>
          ) : null}
          {!['app-link', 'clock', 'date', 'text', 'markdown'].includes(widget.type) ? (
            <Text c="dimmed" size="sm">
              该组件类型由代码注册，当前没有可编辑的配置表单。
            </Text>
          ) : null}
          <Group justify="flex-end" mt="sm">
            <Button variant="subtle" color="gray" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              保存配置
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
