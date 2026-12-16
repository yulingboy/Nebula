import { Group, Paper, SimpleGrid, Text, ThemeIcon } from '@mantine/core';
import { IconCheck, IconMinus } from '@tabler/icons-react';
import type { PermissionDefinitionDto } from '@/lib/types';

export function groupDefinitions(
  items: PermissionDefinitionDto[],
): Array<[string, PermissionDefinitionDto[]]> {
  const groups = new Map<string, PermissionDefinitionDto[]>();
  for (const item of items) {
    const list = groups.get(item.group) ?? [];
    list.push(item);
    groups.set(item.group, list);
  }
  return [...groups.entries()];
}

export function PermissionList({
  items,
  active,
}: {
  items: PermissionDefinitionDto[];
  active: Set<string>;
}) {
  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="sm">
      {items.map((item) => {
        const granted = active.has(item.id);
        return (
          <Paper
            key={item.id}
            p="sm"
            style={{ opacity: granted ? 1 : 0.58, borderStyle: granted ? 'solid' : 'dashed' }}
          >
            <Group gap="xs" wrap="nowrap" align="flex-start">
              <ThemeIcon
                size={22}
                radius="xl"
                variant="light"
                color={granted ? 'green' : 'gray'}
                mt={1}
              >
                {granted ? <IconCheck size={13} /> : <IconMinus size={13} />}
              </ThemeIcon>
              <div className="min-w-0">
                <Text size="sm" fw={600}>
                  {item.name}
                  <Text span ff="monospace" size="xs" c="dimmed" ml={8} fw={400}>
                    {item.id}
                  </Text>
                </Text>
                <Text size="xs" c="dimmed">
                  {item.description}
                </Text>
              </div>
            </Group>
          </Paper>
        );
      })}
    </SimpleGrid>
  );
}
