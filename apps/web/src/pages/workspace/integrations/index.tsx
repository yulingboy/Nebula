import { Badge, List, Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconPlug, IconRoute } from '@tabler/icons-react';
import { PageContainer, PageHeader } from '@/components/common/ui';

const planned = [
  { name: 'Portainer', description: '容器与环境概览（只读优先）' },
  { name: 'Jellyfin / Plex', description: '媒体服务状态与最近添加' },
  { name: 'Home Assistant', description: '实体状态与受控服务调用' },
];

export function IntegrationsPage() {
  return (
    <PageContainer size="compact">
      <PageHeader
        title="服务集成"
        description="连接外部 API，为看板组件提供实时数据。凭据由服务端加密保存，不会返回浏览器。"
      />
      <Paper p="xl">
        <Stack align="center" py="lg">
          <ThemeIcon size={52} radius="xl" variant="light" color="gray">
            <IconPlug size={26} />
          </ThemeIcon>
          <Title order={3}>服务集成将在 P1 阶段启用</Title>
          <Text c="dimmed" size="sm" ta="center" maw={560}>
            当前版本已完成核心工程、认证、群组权限、应用与看板。集成注册、凭据加密、连接测试与受控出站访问尚未实现，
            因此这里不展示虚假的可操作入口。
          </Text>
        </Stack>
        <Stack gap="sm" mt="lg">
          <Text fw={600} size="sm">
            已规划的连接器
          </Text>
          <List
            spacing="sm"
            size="sm"
            icon={
              <ThemeIcon size={22} radius="xl" variant="light" color="gray">
                <IconRoute size={13} />
              </ThemeIcon>
            }
          >
            {planned.map((item) => (
              <List.Item key={item.name}>
                <Text span fw={500}>
                  {item.name}
                </Text>{' '}
                <Badge size="xs" variant="light" color="gray" ml={4}>
                  P1
                </Badge>
                <Text size="xs" c="dimmed">
                  {item.description}
                </Text>
              </List.Item>
            ))}
          </List>
        </Stack>
      </Paper>
    </PageContainer>
  );
}
