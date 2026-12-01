import { createContext, useContext, type ReactNode } from 'react';
import { useMMKVString } from 'react-native-mmkv';
import { storage } from '../storage/storage';
import {
  defaultTheme,
  highContrastTheme,
  type Theme,
  type ThemeMode,
} from './tokens';

const ThemeContext = createContext<Theme>(defaultTheme);

const MODE_KEY = 'theme.mode.v1';

/**
 * KRDS 화면 모드: 기본 / 고대비. 다크 모드는 KRDS에 없어서 두지 않습니다.
 * 선택은 기기 안에 저장합니다.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode] = useThemeMode();
  return (
    <ThemeContext.Provider
      value={mode === 'highContrast' ? highContrastTheme : defaultTheme}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

export function useThemeMode(): [ThemeMode, (m: ThemeMode) => void] {
  const [value, setValue] = useMMKVString(MODE_KEY, storage);
  const mode: ThemeMode = value === 'highContrast' ? 'highContrast' : 'default';
  return [mode, (m: ThemeMode) => setValue(m)];
}
