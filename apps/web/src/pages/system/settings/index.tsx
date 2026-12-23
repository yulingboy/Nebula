import { keys } from '@/app/query-keys';
import { useState } from 'react';
import {
  Badge,
  Button,
  ColorInput,
  Group,
  NumberInput,
  Paper,
  Select,
  Stack,
  Switch,
  Tabs,
  Text,
  TextInput,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  ScrollRegion,
} from '@/components/common/ui';
import { useCan } from '@/hooks/use-me';
import { getSettings, updateSettings } from '@/api';
import { THEME_COLOR_SWATCHES } from '@/app/theme';
import type { SettingsItem } from '@/types';

function SettingField({
  item,
  value,
  disabled,
  onChange,
}: {
  item: SettingsItem;
  value: unknown;
  disabled: boolean;
  onChange: (value: unknown) => void;
}) {
  const common = { label: item.label, description: item.description, disabled };
  const text = typeof value === 'string' ? value : '';
  switch (item.inputType) {
    case 'number':
      return (
        <NumberInput
          {...common}
          maw={360}
          value={typeof value === 'number' ? value : text}
          placeholder={String(item.defaultValue)}
          onChange={onChange}
          min={item.min}
          max={item.max}
          allowDecimal={false}
          clampBehavior="none"
          hideControls
          error={validNumber(item, value) ? undefined : `请输入 ${item.min}–${item.max} 之间的整数`}
        />
      );
    case 'boolean':
      return (
        <Switch
          {...common}
          checked={value === true}
          onChange={(event) => onChange(event.currentTarget.checked)}
        />
      );
    case 'select':
      return (
        <Select
          {...common}
          maw={360}
          data={item.options ?? []}
          placeholder="请选择"
          allowDeselect={false}
          value={text}
          onChange={onChange}
        />
      );
    case 'color':
      return (
        <ColorInput
          {...common}
          maw={360}
          value={text}
          placeholder="#RRGGBB"
          onChange={onChange}
          format="hex"
          swatches={THEME_COLOR_SWATCHES}
        />
      );
    default:
      return (
        <TextInput
          {...common}
          placeholder={`请输入${item.label}`}
          value={text}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      );
  }
}

function validNumber(item: SettingsItem, value: unknown) {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    (item.min === undefined || value >= item.min) &&
    (item.max === undefined || value <= item.max)
  );
}

function cleanupSetting(item: SettingsItem) {
  return (
    item.key === 'security.auditRetentionDays' ||
    item.key === 'operations.autoCleanupScheduleEnabled'
  );
}

function applicationNote(item: SettingsItem) {
  if (cleanupSetting(item)) return '下次执行时生效';
  if (item.key === 'appearance.defaultTheme') return '新访客生效';
  return item.restartRequired ? '需重启' : '保存后生效';
}

export function SettingsPage() {
  const can = useCan();
  const canEdit = can('settings:update');
  const client = useQueryClient();
  const [tab, setTab] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const query = useQuery({ queryKey: keys.settings, queryFn: getSettings, staleTime: 60_000 });
  const save = useMutation({
    mutationFn: updateSettings,
    onSuccess: async () => {
      await Promise.all(
        [keys.settings, keys.setup, keys.me, keys.systemLogs, keys.health, keys.jobs].map((key) =>
          client.invalidateQueries({ queryKey: key }),
        ),
      );
      setDraft({});
      notifications.show({
        title: '设置已保存',
        message: '已更新本次修改的设置。',
        color: 'green',
      });
    },
  });
  const submit = () => {
    const invalid = query.data?.items.find(
      (item) =>
        item.inputType === 'number' && item.key in draft && !validNumber(item, draft[item.key]),
    );
    if (invalid) {
      setTab(invalid.category);
      return;
    }
    save.mutate(draft);
  };
  return (
    <PageContainer size="compact">
      <PageHeader
        title="系统设置"
        description="切换分类时，未保存的修改会保留。"
        actions={
          canEdit ? (
            <Button loading={save.isPending} disabled={!Object.keys(draft).length} onClick={submit}>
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
        <ScrollRegion>
          <Paper p="lg">
            <Tabs value={tab ?? query.data.categories[0]} onChange={setTab}>
              <Tabs.List grow>
                {query.data.categories.map((category) => (
                  <Tabs.Tab px={{ base: 4, sm: 'md' }} key={category} value={category}>
                    {category}
                  </Tabs.Tab>
                ))}
              </Tabs.List>
              {query.data.categories.map((category) => (
                <Tabs.Panel key={category} value={category} pt="lg">
                  <Stack gap="lg">
                    {query.data.items
                      .filter((item) => item.category === category)
                      .map((item) => (
                        <div key={item.key}>
                          <SettingField
                            item={item}
                            value={draft[item.key] ?? item.value}
                            disabled={
                              !canEdit ||
                              save.isPending ||
                              (cleanupSetting(item) && !can('job:manage'))
                            }
                            onChange={(value) =>
                              setDraft((current) => {
                                const next = { ...current };
                                if (value === item.value) delete next[item.key];
                                else next[item.key] = value;
                                return next;
                              })
                            }
                          />
                          <Group gap={8} mt={6}>
                            <Text visibleFrom="sm" size="xs" ff="monospace">
                              {item.key}
                            </Text>
                            <Badge variant="default" size="sm">
                              {cleanupSetting(item) && !can('job:manage')
                                ? '需要任务管理权限'
                                : applicationNote(item)}
                            </Badge>
                          </Group>
                        </div>
                      ))}
                  </Stack>
                </Tabs.Panel>
              ))}
            </Tabs>
          </Paper>
        </ScrollRegion>
      )}
    </PageContainer>
  );
}
