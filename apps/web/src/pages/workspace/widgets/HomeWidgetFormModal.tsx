import { keys } from '@/app/query-keys';
import {
  Button,
  Group,
  Modal,
  SegmentedControl,
  Select,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createHomeWidget, updateHomeWidget } from '@/api';
import type { HomeWidgetItem, HomeWidgetType } from '@/types';
import {
  HOME_WIDGET_DEFINITIONS,
  parseQuickLinksText,
  quickLinksFromConfig,
  quickLinksToText,
} from '@/widgets/definitions';
import { safeExternalUrl } from '@/utils/format';

type WidgetFormValues = {
  type: HomeWidgetType;
  title: string;
  clockFormat: '24h' | '12h';
  showSeconds: boolean;
  content: string;
  linksText: string;
};

function validateLinks(value: string): string | null {
  for (const line of value
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean)) {
    const [label, ...urlParts] = line.split('|');
    const url = urlParts.join('|').trim();
    if (!label?.trim() || !safeExternalUrl(url)) {
      return '每行格式必须是“名称 | http(s)://链接”';
    }
  }
  return null;
}

export function HomeWidgetFormModal({
  editing,
  onClose,
}: {
  editing: HomeWidgetItem | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const form = useForm<WidgetFormValues>({
    initialValues: {
      type: editing?.type ?? 'clock',
      title: editing?.title ?? '',
      clockFormat: editing?.config.format === '12h' ? '12h' : '24h',
      showSeconds: editing?.config.showSeconds === true,
      content: typeof editing?.config.content === 'string' ? editing.config.content : '',
      linksText: quickLinksToText(editing ? quickLinksFromConfig(editing.config) : []),
    },
    validate: {
      title: (value) => (value.trim().length <= 80 ? null : '标题最多 80 个字符'),
      linksText: (value, values) => (values.type === 'quick-links' ? validateLinks(value) : null),
    },
  });
  const save = useMutation({
    mutationFn: (values: WidgetFormValues) => {
      let config: Record<string, unknown> = {};
      if (values.type === 'clock') {
        config = { format: values.clockFormat, showSeconds: values.showSeconds };
      } else if (values.type === 'note') {
        config = { content: values.content };
      } else if (values.type === 'quick-links') {
        config = { links: parseQuickLinksText(values.linksText) };
      }
      const input = { type: values.type, title: values.title.trim(), config };
      return editing
        ? updateHomeWidget(editing.id, input)
        : createHomeWidget({ ...input, enabled: true });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.widgets });
      notifications.show({
        title: editing ? '小组件已更新' : '小组件已添加',
        message: '首页小组件已同步更新',
        color: 'green',
      });
      onClose();
    },
  });
  const type = form.values.type;
  const definition = HOME_WIDGET_DEFINITIONS.find((item) => item.type === type);

  return (
    <Modal
      opened
      onClose={onClose}
      title={editing ? '编辑小组件' : '新增小组件'}
      centered
      size="lg"
    >
      <form onSubmit={form.onSubmit((values) => save.mutate(values))}>
        <Stack>
          <Select
            label="组件类型"
            data={HOME_WIDGET_DEFINITIONS.map((item) => ({
              value: item.type,
              label: item.name,
            }))}
            disabled={Boolean(editing)}
            {...form.getInputProps('type')}
            description={definition?.description}
          />
          <TextInput
            label="标题"
            placeholder={definition?.name}
            description="留空时使用组件名称"
            {...form.getInputProps('title')}
          />
          {type === 'clock' ? (
            <>
              <SegmentedControl
                data={[
                  { label: '24 小时', value: '24h' },
                  { label: '12 小时', value: '12h' },
                ]}
                {...form.getInputProps('clockFormat')}
              />
              <Switch label="显示秒" {...form.getInputProps('showSeconds', { type: 'checkbox' })} />
            </>
          ) : null}
          {type === 'note' ? (
            <Textarea
              label="内容"
              placeholder="写下需要展示的说明文字"
              autosize
              minRows={4}
              maxLength={2000}
              {...form.getInputProps('content')}
            />
          ) : null}
          {type === 'quick-links' ? (
            <Textarea
              label="快捷链接"
              description="每行一个：名称 | https://example.com"
              placeholder={'文档 | https://docs.example.com\n状态页 | https://status.example.com'}
              autosize
              minRows={4}
              {...form.getInputProps('linksText')}
            />
          ) : null}
          {type === 'calendar' || type === 'system-overview' ? (
            <Text size="sm" c="dimmed">
              此小组件无需额外配置。
            </Text>
          ) : null}
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" loading={save.isPending}>
              {editing ? '保存修改' : '添加小组件'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
