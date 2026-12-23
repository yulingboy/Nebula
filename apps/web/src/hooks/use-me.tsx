import { keys } from '@/app/query-keys';
import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { Button, Center, Loader, Paper, Stack, Text } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { Navigate } from 'react-router';
import { ApiError } from '@workspace/api-client';
import { getMe } from '@/api';
import type { MeResponse } from '@/types';

const MeContext = createContext<MeResponse | null>(null);

export function MeProvider({ children }: { children: ReactNode }) {
  const query = useQuery({
    queryKey: keys.me,
    queryFn: getMe,
    staleTime: 30_000,
  });

  if (query.isPending) {
    return (
      <Center mih="100vh">
        <Stack align="center" gap="sm">
          <Loader size="sm" />
          <Text c="dimmed" size="sm">
            正在确认登录状态…
          </Text>
        </Stack>
      </Center>
    );
  }
  if (query.isError) {
    if (query.error instanceof ApiError && query.error.status === 401) {
      return <Navigate to="/login" replace />;
    }
    return (
      <Center mih="100vh" p="md">
        <Paper p="xl" maw={420}>
          <Stack align="center">
            <Text fw={600}>无法读取当前用户</Text>
            <Text c="dimmed" size="sm" ta="center">
              请确认 API 与数据库可用后重试。
            </Text>
            <Button variant="light" onClick={() => void query.refetch()}>
              重试
            </Button>
          </Stack>
        </Paper>
      </Center>
    );
  }
  return <MeContext.Provider value={query.data}>{children}</MeContext.Provider>;
}

export function useMe(): MeResponse {
  const context = useContext(MeContext);
  if (!context) throw new Error('useMe 必须在 MeProvider 内使用');
  return context;
}

export function useCan() {
  const me = useMe();
  return useCallback(
    (permission?: string) => !permission || me.permissions.includes(permission),
    [me.permissions],
  );
}
