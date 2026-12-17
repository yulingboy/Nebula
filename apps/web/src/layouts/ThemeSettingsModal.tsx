import {
  Button,
  Group,
  Modal,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  Tooltip,
  UnstyledButton,
  useMantineColorScheme,
} from '@mantine/core';
import { IconCheck, IconDeviceDesktop, IconMoon, IconSun } from '@tabler/icons-react';
import { THEME_COLOR_SWATCHES } from '@/app/theme';
import { useThemeSettings } from '@/app/theme-settings-context';

const colorSchemeOptions = [
  { value: 'light', label: '浅色', description: '明亮、清晰', icon: IconSun },
  { value: 'dark', label: '深色', description: '低光环境更舒适', icon: IconMoon },
  { value: 'auto', label: '跟随系统', description: '自动匹配系统外观', icon: IconDeviceDesktop },
] as const;

export function ThemeSettingsModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const { primaryColor, setUserPrimaryColor } = useThemeSettings();

  return (
    <Modal opened={opened} onClose={onClose} title="主题设置" centered size="lg">
      <Stack gap="lg">
        <div>
          <Text fw={600} mb="xs">
            显示模式
          </Text>
          <SimpleGrid cols={3} spacing="sm">
            {colorSchemeOptions.map((option) => {
              const Icon = option.icon;
              const active = colorScheme === option.value;
              return (
                <UnstyledButton
                  key={option.value}
                  aria-pressed={active}
                  onClick={() => setColorScheme(option.value)}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    active
                      ? 'border-[var(--mantine-primary-color-filled)] bg-[var(--mantine-primary-color-light)]'
                      : 'border-[var(--mantine-color-default-border)] hover:border-[var(--mantine-primary-color-filled)]'
                  }`}
                >
                  <Group gap="xs">
                    <ThemeIcon
                      size={30}
                      radius="md"
                      variant={active ? 'filled' : 'light'}
                      color="brand"
                    >
                      <Icon size={16} />
                    </ThemeIcon>
                    <Text size="sm" fw={600}>
                      {option.label}
                    </Text>
                  </Group>
                  <Text size="xs" c="dimmed" mt={6}>
                    {option.description}
                  </Text>
                </UnstyledButton>
              );
            })}
          </SimpleGrid>
        </div>
        <div>
          <Group justify="space-between" align="baseline">
            <Text fw={600}>主题色</Text>
            <Button size="xs" variant="default" onClick={() => setUserPrimaryColor(null)}>
              使用系统默认
            </Button>
          </Group>
          <Group gap="sm" mt="xs">
            {THEME_COLOR_SWATCHES.map((color) => {
              const active = primaryColor.toLowerCase() === color.toLowerCase();
              return (
                <Tooltip key={color} label={color}>
                  <UnstyledButton
                    aria-label={`主题色 ${color}`}
                    aria-pressed={active}
                    onClick={() => setUserPrimaryColor(color)}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border-2 ${
                      active ? 'border-[var(--mantine-color-text)]' : 'border-transparent'
                    }`}
                  >
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-full text-white"
                      style={{ backgroundColor: color }}
                    >
                      {active ? <IconCheck size={15} stroke={3} /> : null}
                    </span>
                  </UnstyledButton>
                </Tooltip>
              );
            })}
          </Group>
        </div>
        <Text size="xs" c="dimmed">
          主色仅保存在当前浏览器中；管理员在系统设置里配置的全局主色仍是其他用户的默认值。
        </Text>
      </Stack>
    </Modal>
  );
}
