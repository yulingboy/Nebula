import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MantineProvider, useMantineColorScheme } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import { Notifications } from '@mantine/notifications';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { authClient } from '@/app/auth-client';
import { getSettings } from '@/api';
import { queryClient } from '@/app/query-client';
import { createWorkspaceTheme } from './theme';
import {
  COLOR_SCHEME_KEY,
  DEFAULT_PRIMARY,
  PRIMARY_KEY,
  USER_PRIMARY_KEY,
  ThemeSettingsContext,
} from './theme-settings-context';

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
    queryFn: getSettings,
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
  const [systemPrimaryColor, setSystemPrimaryColor] = useState(() => {
    try {
      return window.localStorage.getItem(PRIMARY_KEY) ?? DEFAULT_PRIMARY;
    } catch {
      return DEFAULT_PRIMARY;
    }
  });
  const [userPrimaryColor, setUserPrimaryColorState] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(USER_PRIMARY_KEY);
    } catch {
      return null;
    }
  });
  const primaryColor = userPrimaryColor ?? systemPrimaryColor;

  useEffect(() => {
    try {
      window.localStorage.setItem(PRIMARY_KEY, systemPrimaryColor);
    } catch {
      // 忽略存储失败。
    }
  }, [systemPrimaryColor]);

  const theme = useMemo(() => createWorkspaceTheme(primaryColor), [primaryColor]);
  const setUserPrimaryColor = useCallback((color: string | null) => {
    setUserPrimaryColorState(color);
    try {
      if (color) {
        window.localStorage.setItem(USER_PRIMARY_KEY, color);
      } else {
        window.localStorage.removeItem(USER_PRIMARY_KEY);
      }
    } catch {
      // localStorage 不可用时仅保留内存主题状态。
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeSettingsContext.Provider value={{ primaryColor, setUserPrimaryColor }}>
        <MantineProvider theme={theme} defaultColorScheme="auto">
          <ModalsProvider>
            <Notifications position="top-right" limit={4} />
            <RuntimeSettingsSync onPrimaryColorChange={setSystemPrimaryColor} />
            {children}
          </ModalsProvider>
        </MantineProvider>
      </ThemeSettingsContext.Provider>
    </QueryClientProvider>
  );
}
