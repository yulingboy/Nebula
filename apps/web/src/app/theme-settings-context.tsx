import { createContext, useContext } from 'react';

export const COLOR_SCHEME_KEY = 'mantine-color-scheme-value';
export const PRIMARY_KEY = 'workspace-primary-color';
export const USER_PRIMARY_KEY = 'workspace-user-primary-color';
export const DEFAULT_PRIMARY = '#ED4B50';

export interface ThemeSettingsValue {
  primaryColor: string;
  setUserPrimaryColor: (color: string | null) => void;
}

export const ThemeSettingsContext = createContext<ThemeSettingsValue | null>(null);

export function useThemeSettings(): ThemeSettingsValue {
  const value = useContext(ThemeSettingsContext);
  if (!value) throw new Error('useThemeSettings 必须在 ThemeSettingsContext.Provider 内使用');
  return value;
}
