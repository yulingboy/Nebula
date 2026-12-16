import { Button, Group, Modal, Paper, Text } from '@mantine/core';
import { WIDGET_DEFINITIONS } from '@workspace/widgets';

export function AddWidgetModal({
  opened,
  onClose,
  pendingType,
  onAdd,
}: {
  opened: boolean;
  onClose: () => void;
  pendingType: string | null;
  onAdd: (type: string) => void;
}) {
  return (
    <Modal opened={opened} onClose={onClose} title="添加组件" centered size="lg">
      <Text size="sm" c="dimmed" mb="md">
        组件定义由代码注册，首版不支持从外部安装任意 JavaScript。
      </Text>
      <div className="grid gap-3 sm:grid-cols-2">
        {WIDGET_DEFINITIONS.map((definition) => (
          <Paper key={definition.type} p="md">
            <Text fw={600} size="sm">
              {definition.name}
            </Text>
            <Text size="xs" c="dimmed" mt={4} mb="sm">
              {definition.description}
            </Text>
            <Group justify="space-between">
              <Text size="xs" c="dimmed">
                {definition.category} · {definition.defaultSize.w}×{definition.defaultSize.h}
              </Text>
              <Button
                size="xs"
                variant="light"
                loading={pendingType === definition.type}
                onClick={() => onAdd(definition.type)}
              >
                添加
              </Button>
            </Group>
          </Paper>
        ))}
      </div>
    </Modal>
  );
}
