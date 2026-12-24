import { keys } from '@/app/query-keys';
import { useEffect, type ReactNode } from 'react';
import { ScrollArea, Paper, Stack, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { getSetupStatus } from '@/api';

export function AuthLayout({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const statusQuery = useQuery({
    queryKey: keys.setup,
    queryFn: getSetupStatus,
    staleTime: 0,
  });
  const siteName = statusQuery.data?.siteName?.trim() || 'Workspace';
  const siteDescription = statusQuery.data?.siteDescription?.trim() || '自托管应用管理平台';

  useEffect(() => {
    document.title = siteName;
  }, [siteName]);

  return (
    <ScrollArea h="100dvh" scrollbars="y">
      <div className="flex min-h-dvh items-center justify-center px-4 py-10">
        <div className="w-full max-w-[430px]">
          <Stack align="center" gap={8} mb="lg">
            <img src="/favicon.svg" alt={siteName} width={42} height={42} className="rounded-xl" />
            <Title order={2} fw={700}>
              {siteName}
            </Title>
            <Text c="dimmed" size="xs">
              {siteDescription}
            </Text>
          </Stack>
          <Paper p="xl" radius="lg">
            <Stack gap="xs" mb="lg">
              <Title order={3} fw={600}>
                {title}
              </Title>
              {description ? (
                <Text c="dimmed" size="sm">
                  {description}
                </Text>
              ) : null}
            </Stack>
            {children}
          </Paper>
          {footer ? (
            <div className="mt-3 text-[var(--mantine-color-dimmed)] text-center text-xs">
              {footer}
            </div>
          ) : null}
        </div>
      </div>
    </ScrollArea>
  );
}
