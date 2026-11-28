import { createContext, useContext, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { darkTheme, lightTheme, type Theme } from './tokens';

/** 다크 모드 선택. 1차는 시스템 설정만 따르고, 설정 화면(2차)에서 직접 선택을 붙입니다. */
export type ThemeMode = 'system' | 'light' | 'dark';

const ThemeContext = createContext<Theme>(lightTheme);

export function ThemeProvider({
  mode = 'system',
  children,
}: {
  mode?: ThemeMode;
  children: ReactNode;
}) {
  const scheme = useColorScheme();
  const dark = mode === 'system' ? scheme === 'dark' : mode === 'dark';
  return (
    <ThemeContext.Provider value={dark ? darkTheme : lightTheme}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
