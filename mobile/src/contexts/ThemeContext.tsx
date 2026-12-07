import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ASYNC_STORE_KEYS } from '@/constants/config';
import { getPalette, ThemePalette } from '@/theme/tokens';
import { WorkspaceThemeMode } from '@/types';

interface ThemeContextValue {
  themeMode: WorkspaceThemeMode;
  isDark: boolean;
  palette: ThemePalette;
  toggleTheme: () => void;
  setThemeMode: (mode: WorkspaceThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  themeMode: 'light',
  isDark: false,
  palette: getPalette('light'),
  toggleTheme: () => {},
  setThemeMode: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeMode, setThemeModeState] = useState<WorkspaceThemeMode>('light');

  useEffect(() => {
    AsyncStorage.getItem(ASYNC_STORE_KEYS.THEME_MODE)
      .then((stored) => {
        if (stored === 'dark' || stored === 'light') {
          setThemeModeState(stored);
        }
      })
      .catch(() => {});
  }, []);

  const setThemeMode = useCallback((mode: WorkspaceThemeMode) => {
    setThemeModeState(mode);
    AsyncStorage.setItem(ASYNC_STORE_KEYS.THEME_MODE, mode).catch(() => {});
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeModeState((prev) => {
      const next: WorkspaceThemeMode = prev === 'dark' ? 'light' : 'dark';
      AsyncStorage.setItem(ASYNC_STORE_KEYS.THEME_MODE, next).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      themeMode,
      isDark: themeMode === 'dark',
      palette: getPalette(themeMode),
      toggleTheme,
      setThemeMode,
    }),
    [themeMode, toggleTheme, setThemeMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
