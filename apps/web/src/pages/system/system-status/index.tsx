import {
  Badge,
  Button,
  Group,
  Paper,
  Progress,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { IconActivity, IconDatabase, IconRefresh, IconServer, IconWifi } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { ErrorState, LoadingState, PageContainer, PageHeader } from '@/components/common/ui';
import { api } from '@workspace/api-client';
import { formatBytes, formatDateTime, formatDuration } from '@/lib/format';

interface Check {
  ok: boolean;
  latencyMs: number | null;
  error?: string;
}

interface HealthResponse {
  ok: boolean;
  checks: { database: Check; redis: Check };
  version: string;
  uptimeSeconds: number;
  runtime: { name: string; version: string; platform: string; arch: string };
  memory: { rssBytes: number; heapUsedBytes: number; heapTotalBytes: number };
  logBuffer: { capacity: number; captured: number; persistent: boolean };
  timestamp: string;
}

function CheckCard({
  title,
  description,
  check,
  icon,
}: {
  title: string;
  description: string;
  check: Check;
  icon: React.ReactNode;
}) {
  return (
    <Paper p="lg">
      <Group justify="space-between" mb="sm">
        <Group gap="sm">
          <ThemeIcon variant="light" color={check.ok ? 'green' : 'red'} size={36} radius="md">
            {icon}
          </ThemeIcon>
          <div>
            <Text fw={600}>{title}</Text>
            <Text size="xs" c="dimmed">
              {description}
            </Text>
          </div>
        </Group>
        <Badge variant="light" color={check.ok ? 'green' : 'red'}>
          {check.ok ? '正常' : '异常'}
        </Badge>
      </Group>
      <Text size="sm" c="dimmed">
        {check.ok ? `响应时间 ${check.latencyMs ?? '—'} ms` : (check.error ?? '检查失败')}
      </Text>
    </Paper>
  );
}

export function SystemStatusPage() {
  const query = useQuery({
    queryKey: ['system-health'],
    queryFn: () => api.get<HealthResponse>('/system/health'),
    refetchInterval: 15_000,
  });
  return (
    <PageContainer size="wide">
      <PageHeader
        title="系统状态"
        description="API、PostgreSQL、Redis 的就绪状态与运行时信息。敏感详情仅对有 system:read 权限的用户开放。"
        actions={
          query.isError ? undefined : (
            <Button
              variant="default"
              leftSection={<IconRefresh size={15} />}
              onClick={() => void query.refetch()}
              loading={query.isFetching}
            >
              重新检查
            </Button>
          )
        }
      />
      {query.isPending ? (
        <LoadingState label="正在执行健康检查…" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Stack gap="lg">
          <SimpleGrid cols={{ base: 1, md: 3 }}>
            <CheckCard
              title="NestJS API"
              description="当前进程响应"
              icon={<IconServer size={18} />}
              check={{ ok: true, latencyMs: 0 }}
            />
            <CheckCard
              title="PostgreSQL"
              description="业务数据真实来源"
              icon={<IconDatabase size={18} />}
              check={query.data.checks.database}
            />
            <CheckCard
              title="Redis"
              description="缓存、认证辅助存储与限流"
              icon={<IconWifi size={18} />}
              check={query.data.checks.redis}
            />
          </SimpleGrid>
          <SimpleGrid cols={{ base: 1, lg: 2 }}>
            <Paper p="lg">
              <Group mb="md">
                <ThemeIcon variant="light" color="gray" radius="md">
                  <IconActivity size={19} />
                </ThemeIcon>
                <Title order={3}>运行时</Title>
              </Group>
              <Stack gap="xs">
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">
                    构建版本
                  </Text>
                  <Text size="sm" fw={500}>
                    {query.data.version}
                  </Text>
                </Group>
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">
                    运行时
                  </Text>
                  <Text size="sm" fw={500}>
                    {query.data.runtime.name} {query.data.runtime.version} ·{' '}
                    {query.data.runtime.platform}/{query.data.runtime.arch}
                  </Text>
                </Group>
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">
                    运行时长
                  </Text>
                  <Text size="sm" fw={500}>
                    {formatDuration(query.data.uptimeSeconds)}
                  </Text>
                </Group>
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">
                    最近检查
                  </Text>
                  <Text size="sm" fw={500}>
                    {formatDateTime(query.data.timestamp)}
                  </Text>
                </Group>
                <Text size="xs" c="dimmed" mt="xs">
                  每次刷新自动每 15 秒轮询一次，不暴露数据库连接地址、密钥或堆栈。
                </Text>
              </Stack>
            </Paper>
            <Paper p="lg">
              <Title order={3} mb="md">
                内存与日志缓冲
              </Title>
              <Stack gap="sm">
                <div>
                  <Group justify="space-between" mb={4}>
                    <Text size="sm" c="dimmed">
                      进程 RSS
                    </Text>
                    <Text size="sm" fw={500}>
                      {formatBytes(query.data.memory.rssBytes)}
                    </Text>
                  </Group>
                  <Progress
                    value={Math.min(100, (query.data.memory.rssBytes / (1024 * 1024 * 1024)) * 100)}
                    size="sm"
                    color="brand"
                  />
                </div>
                <div>
                  <Group justify="space-between" mb={4}>
                    <Text size="sm" c="dimmed">
                      已用堆内存
                    </Text>
                    <Text size="sm" fw={500}>
                      {formatBytes(query.data.memory.heapUsedBytes)}
                    </Text>
                  </Group>
                  <Progress
                    value={Math.min(
                      100,
                      (query.data.memory.heapUsedBytes /
                        Math.max(1, query.data.memory.heapTotalBytes)) *
                        100,
                    )}
                    size="sm"
                    color="brand"
                  />
                </div>
                <Text size="sm" c="dimmed">
                  运行日志缓冲：{query.data.logBuffer.captured} / {query.data.logBuffer.capacity}{' '}
                  条，
                  {query.data.logBuffer.persistent ? '持久化' : '进程内存储（重启清空）'}。
                </Text>
                <Button
                  component="a"
                  href="/system-logs"
                  variant="light"
                  size="xs"
                  className="self-start"
                >
                  查看系统日志
                </Button>
              </Stack>
            </Paper>
          </SimpleGrid>
        </Stack>
      )}
    </PageContainer>
  );
}
