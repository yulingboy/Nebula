import { Badge, Button, Group, Paper, SimpleGrid, Stack, Text, ThemeIcon } from '@mantine/core';
import {
  IconApps,
  IconCalendar,
  IconClock,
  IconLayoutGrid,
  IconMarkdown,
  IconTypography,
} from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  ScrollRegion,
} from '@/components/common/ui';
import { api } from '@/lib/api-client';
import type { WidgetDefinitionDto } from '@/lib/types';

const icons: Record<string, typeof IconApps> = {
  'app-link': IconApps,
  clock: IconClock,
  date: IconCalendar,
  text: IconTypography,
  markdown: IconMarkdown,
};

export function WidgetsPage() {
  const query = useQuery({
    queryKey: ['widget-definitions'],
    queryFn: () => api.get<{ items: WidgetDefinitionDto[] }>('/widgets/definitions'),
  });

  return (
    <PageContainer size="wide">
      <PageHeader
        title="组件管理"
        description="组件定义由代码注册并随应用版本发布。实例在仪表盘看板中创建、配置和授权，不提供任意第三方脚本安装。"
        actions={
          <Link to="/dashboard">
            <Button variant="default" leftSection={<IconLayoutGrid size={16} />}>
              前往看板
            </Button>
          </Link>
        }
      />
      <ScrollRegion className="pr-1">
        {query.isPending ? (
          <LoadingState label="正在读取组件注册表…" />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : query.data.items.length === 0 ? (
          <EmptyState icon={<IconLayoutGrid size={22} />} title="没有可用组件" />
        ) : (
          <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
            {query.data.items.map((definition) => {
              const Icon = icons[definition.type] ?? IconLayoutGrid;
              return (
                <Paper key={definition.type} p="lg">
                  <Group align="flex-start" wrap="nowrap" mb="sm">
                    <ThemeIcon size={40} radius="md" variant="light" color="brand">
                      <Icon size={21} />
                    </ThemeIcon>
                    <div className="min-w-0 flex-1">
                      <Group gap="xs" wrap="nowrap">
                        <Text fw={600} truncate>
                          {definition.name}
                        </Text>
                        <Badge size="xs" variant="light" color="gray">
                          v{definition.configVersion}
                        </Badge>
                      </Group>
                      <Text size="xs" c="dimmed" ff="monospace">
                        {definition.type}
                      </Text>
                    </div>
                  </Group>
                  <Text size="sm" c="dimmed" mih={42}>
                    {definition.description}
                  </Text>
                  <Stack gap={4} mt="md">
                    <Text size="xs" c="dimmed">
                      分类：{definition.category} · 默认尺寸 {definition.defaultSize.w}×
                      {definition.defaultSize.h} · 最小 {definition.minSize.w}×
                      {definition.minSize.h}
                    </Text>
                    <Text size="xs" c="dimmed">
                      所需权限：{definition.requiredPermissions.join('、') || '无'} ·{' '}
                      {definition.requiresIntegration ? '依赖服务集成' : '无集成依赖'}
                    </Text>
                  </Stack>
                </Paper>
              );
            })}
          </SimpleGrid>
        )}
      </ScrollRegion>
    </PageContainer>
  );
}
