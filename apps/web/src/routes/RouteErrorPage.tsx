import { Button, Center, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { Link, isRouteErrorResponse, useRouteError } from 'react-router';

export function RouteErrorPage() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : '发生了未知错误';

  return (
    <Center mih="100dvh" p="md">
      <Paper p="xl" maw={520}>
        <Stack align="center" gap="sm">
          <Title order={2}>页面出错了</Title>
          <Text size="sm" c="dimmed" ta="center">
            页面渲染过程中发生异常。请刷新重试；如果问题持续，请联系管理员并提供下方信息。
          </Text>
          <Text size="xs" ff="monospace" ta="center" style={{ overflowWrap: 'anywhere' }}>
            {message}
          </Text>
          <Group justify="center" mt="sm">
            <Button variant="default" onClick={() => window.location.reload()}>
              刷新页面
            </Button>
            <Button component={Link} to="/dashboard">
              返回仪表盘
            </Button>
          </Group>
        </Stack>
      </Paper>
    </Center>
  );
}
