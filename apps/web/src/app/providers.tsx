import { useEffect, useMemo, useRef, useState } from 'react';
import { MantineProvider, useMantineColorScheme } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import { Notifications } from '@mantine/notifications';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { authClient } from '@/lib/auth-client';
import { api } from '@workspace/api-client';
import { queryClient } from '@/lib/query-client';
import type { SettingsResponse } from '@/lib/types';
import { createWorkspaceTheme } from './theme';

const COLOR_SCHEME_KEY = 'mantine-color-scheme-value';
const PRIMARY_KEY = 'workspace-primary-color';
const DEFAULT_PRIMARY = '#ED4B50';

function RuntimeSettingsSync({
  onPrimaryColorChange,
}: {
  onPrimaryColorChange: (color: string) => void;
}) {
  const { setColorScheme } = useMantineColorScheme();
  const { data: session } = authClient.useSession();
  const defaultSchemeApplied = useRef(false);
  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.get<SettingsResponse>('/settings'),
    enabled: Boolean(session?.user),
    retry: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    const data = settingsQuery.data;
    if (!data) return;
    const primary = data.values['appearance.primaryColor'];
    if (typeof primary === 'string') onPrimaryColorChange(primary);
    const siteName = data.values['general.siteName'];
    if (typeof siteName === 'string' && siteName.trim()) document.title = siteName;
    if (!defaultSchemeApplied.current) {
      defaultSchemeApplied.current = true;
      try {
        if (!window.localStorage.getItem(COLOR_SCHEME_KEY)) {
          const theme = data.values['appearance.defaultTheme'];
          if (theme === 'light' || theme === 'dark' || theme === 'system') {
            setColorScheme(theme === 'system' ? 'auto' : theme);
          }
        }
      } catch {
        // localStorage 不可用时使用 Mantine 默认值。
      }
    }
  }, [settingsQuery.data, onPrimaryColorChange, setColorScheme]);
  return null;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [primaryColor, setPrimaryColor] = useState(() => {
    try {
      return window.localStorage.getItem(PRIMARY_KEY) ?? DEFAULT_PRIMARY;
    } catch {
      return DEFAULT_PRIMARY;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(PRIMARY_KEY, primaryColor);
    } catch {
      // 忽略存储失败。
    }
  }, [primaryColor]);

  const theme = useMemo(() => createWorkspaceTheme(primaryColor), [primaryColor]);

  return (
    <QueryClientProvider client={queryClient}>
      <MantineProvider theme={theme} defaultColorScheme="auto">
        <ModalsProvider>
          <Notifications position="top-right" limit={4} />
          <RuntimeSettingsSync onPrimaryColorChange={setPrimaryColor} />
          {children}
        </ModalsProvider>
      </MantineProvider>
    </QueryClientProvider>
  );
}
