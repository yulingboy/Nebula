import { Button, Center, Paper, Stack, Text } from '@mantine/core';
import { Link, useLocation } from 'react-router';

export function NotFoundPage() {
  const { pathname } = useLocation();
  return (
    <Center mih="100dvh" p="md">
      <Paper p="xl" maw={460}>
        <Stack align="center">
          <Text fw={700} size="48px" lh={1}>
            404
          </Text>
          <Text fw={600}>页面不存在</Text>
          <Text c="dimmed" size="sm" ta="center">
            找不到地址{' '}
            <Text span ff="monospace">
              {pathname}
            </Text>
            。它可能已被移动，或链接输入有误。
          </Text>
          <Button component={Link} to="/dashboard">
            返回仪表盘
          </Button>
        </Stack>
      </Paper>
    </Center>
  );
}
