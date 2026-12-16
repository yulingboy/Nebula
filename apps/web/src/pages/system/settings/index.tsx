import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  ColorInput,
  Group,
  Paper,
  Select,
  Stack,
  Tabs,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconInfoCircle } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ErrorState, LoadingState, PageContainer, PageHeader } from '@/components/common/ui';
import { useCan } from '@/hooks/use-me';
import { api, getErrorMessage } from '@workspace/api-client';
import type { SettingsItem, SettingsResponse } from '@/lib/types';

function SettingField({
  item,
  value,
  onChange,
}: {
  item: SettingsItem;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  if (item.key === 'appearance.defaultTheme') {
    return (
      <Select
        label={item.label}
        description={item.description}
        value={typeof value === 'string' ? value : null}
        onChange={(selected) => onChange(selected ?? 'system')}
        data={[
          { value: 'light', label: '浅色' },
          { value: 'dark', label: '深色' },
          { value: 'system', label: '跟随系统' },
        ]}
        maw={360}
      />
    );
  }
  if (item.key === 'appearance.primaryColor') {
    return (
      <ColorInput
        label={item.label}
        description={item.description}
        value={typeof value === 'string' ? value : '#ED4B50'}
        onChange={onChange}
        format="hex"
        swatches={['#ED4B50', '#228BE6', '#12B886', '#7950F2', '#F08C00', '#212529']}
        maw={360}
      />
    );
  }
  return (
    <TextInput
      label={item.label}
      description={item.description}
      value={typeof value === 'string' ? value : ''}
      onChange={(event) => onChange(event.currentTarget.value)}
      miw={300}
    />
  );
}

export function SettingsPage() {
  const can = useCan();
  const queryClient = useQueryClient();
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [dirty, setDirty] = useState(false);
  const query = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.get<SettingsResponse>('/settings'),
    staleTime: 60_000,
  });
  useEffect(() => {
    if (!query.data) return;
    setValues(query.data.values);
    setDirty(false);
    setActiveCategory((current) => current ?? query.data.categories[0] ?? null);
  }, [query.data]);

  const save = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      api.patch<{ values: Record<string, unknown> }>('/settings', { values }),
    onSuccess: async (result) => {
      setValues(result.values);
      setDirty(false);
      await queryClient.invalidateQueries({ queryKey: ['settings'] });
      notifications.show({
        title: '设置已保存',
        message: '已生效的设置会立即应用到当前界面；无需重启的项目已标注。',
        color: 'green',
      });
    },
    onError: (error) =>
      notifications.show({ title: '保存失败', message: getErrorMessage(error), color: 'red' }),
  });

  return (
    <PageContainer size="compact">
      <PageHeader
        title="系统设置"
        description="只接受代码白名单中声明的配置键与类型。密钥与基础设施连接信息不在此处配置，也不通过 API 返回。"
        actions={
          can('settings:update') ? (
            <Button loading={save.isPending} disabled={!dirty} onClick={() => save.mutate(values)}>
              保存更改
            </Button>
          ) : undefined
        }
      />
      {query.isPending ? (
        <LoadingState label="正在加载系统设置…" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Stack gap="lg">
          <Alert variant="light" color="gray" icon={<IconInfoCircle size={17} />}>
            <Text size="xs">
              当前版本已启用「常规设置」与「外观设置」的真实持久化。认证策略、邮件、存储、日志保留、备份恢复
              等分类将在后续阶段按白名单逐项接入，不会接受任意 Key-Value 写入。
            </Text>
          </Alert>
          <Paper p="lg">
            <Tabs value={activeCategory ?? undefined} onChange={setActiveCategory}>
              <Tabs.List>
                {(query.data.categories ?? []).map((category) => (
                  <Tabs.Tab key={category} value={category}>
                    {category}
                  </Tabs.Tab>
                ))}
              </Tabs.List>
              {(query.data.categories ?? []).map((category) => (
                <Tabs.Panel key={category} value={category} pt="lg">
                  <Stack gap="lg">
                    {query.data.items
                      .filter((item) => item.category === category)
                      .map((item) => (
                        <div key={item.key}>
                          <SettingField
                            item={item}
                            value={values[item.key] ?? item.value}
                            onChange={(value) => {
                              setValues((current) => ({ ...current, [item.key]: value }));
                              setDirty(true);
                            }}
                          />
                          <Group gap={8} mt={6}>
                            <Text size="xs" c="dimmed" ff="monospace">
                              {item.key}
                            </Text>
                            {item.restartRequired ? (
                              <Text size="xs" c="orange.6">
                                需重启
                              </Text>
                            ) : (
                              <Text size="xs" c="dimmed">
                                即时生效
                              </Text>
                            )}
                          </Group>
                        </div>
                      ))}
                  </Stack>
                </Tabs.Panel>
              ))}
            </Tabs>
          </Paper>
          <Paper p="lg">
            <Title order={3} mb="xs">
              尚未接入的设置范围
            </Title>
            <Text size="sm" c="dimmed">
              认证（OAuth、密码策略）、安全（会话与限流策略）、邮件（SMTP）、存储、日志保留、备份恢复与关于系统。
              这些项仍在架构路线的后续阶段；本界面不提供没有后端持久化支撑的开关。
            </Text>
          </Paper>
        </Stack>
      )}
    </PageContainer>
  );
}
