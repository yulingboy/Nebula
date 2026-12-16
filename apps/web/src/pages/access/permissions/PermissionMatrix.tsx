import { Paper, Table, Text, ThemeIcon } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import type { GroupDetail, PermissionDefinitionDto } from '@/lib/types';

export function PermissionMatrix({
  groups,
  permissions,
}: {
  groups: GroupDetail[];
  permissions: PermissionDefinitionDto[];
}) {
  return (
    <Paper p={0}>
      <div className="ws-table-region overflow-auto">
        <Table miw={760} fz="xs" striped>
          <Table.Thead>
            <Table.Tr>
              <Table.Th style={{ minWidth: 230 }}>权限</Table.Th>
              {groups.map((group: GroupDetail) => (
                <Table.Th key={group.id} style={{ textAlign: 'center', minWidth: 112 }}>
                  <Text size="xs" fw={600} ta="center">
                    {group.name}
                  </Text>
                  <Text size="10px" c="dimmed" ta="center">
                    {group.members.length} 人
                  </Text>
                </Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {permissions.map((permission) => (
              <Table.Tr key={permission.id}>
                <Table.Td>
                  <Text size="xs" fw={500}>
                    {permission.name}
                  </Text>
                  <Text size="10px" c="dimmed" ff="monospace">
                    {permission.id}
                  </Text>
                </Table.Td>
                {groups.map((group: GroupDetail) => {
                  const granted = group.permissions.includes(permission.id);
                  return (
                    <Table.Td key={group.id} style={{ textAlign: 'center' }}>
                      {granted ? (
                        <ThemeIcon size={20} radius="xl" variant="light" color="green" mx="auto">
                          <IconCheck size={13} />
                        </ThemeIcon>
                      ) : (
                        <Text c="dimmed">—</Text>
                      )}
                    </Table.Td>
                  );
                })}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </div>
    </Paper>
  );
}
