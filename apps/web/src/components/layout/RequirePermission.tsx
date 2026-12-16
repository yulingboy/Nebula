import type { ReactNode } from 'react';
import { Button, Center, Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconShieldLock } from '@tabler/icons-react';
import { Link } from 'react-router';
import { PageContainer } from '@/components/common/ui';
import { useCan } from '@/hooks/use-me';

export function RequirePermission({
  permission,
  children,
}: {
  permission: string;
  children: ReactNode;
}) {
  const can = useCan();
  if (can(permission)) return <>{children}</>;

  return (
    <PageContainer size="compact">
      <Center mih="60vh">
        <Paper p="xl" maw={440}>
          <Stack align="center" gap="sm">
            <ThemeIcon size={48} radius="xl" variant="light" color="gray">
              <IconShieldLock size={24} />
            </ThemeIcon>
            <Title order={2}>没有访问权限</Title>
            <Text size="sm" c="dimmed" ta="center">
              当前账号缺少访问此页面所需的权限：
              <Text span ff="monospace" fw={600}>
                {permission}
              </Text>
            </Text>
            <Button component={Link} to="/dashboard" variant="default" mt="sm">
              返回仪表盘
            </Button>
          </Stack>
        </Paper>
      </Center>
    </PageContainer>
  );
}
