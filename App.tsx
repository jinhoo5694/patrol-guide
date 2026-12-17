/**
 * patrol-guide 앱 시작점
 *
 * @format
 */

import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ActivationProvider } from './src/activation/ActivationProvider';
import { SplashProvider, useSplash } from './src/app/splash';
import { IntroModal, IntroProvider } from './src/components/IntroModal';
import { RootNavigator } from './src/navigation/RootNavigator';
import { ThemeProvider, useTheme } from './src/theme';

function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <SplashProvider>
          <ThemedStatusBar />
          <ActivationProvider>
            <IntroProvider>
              <RootNavigator />
              <IntroModal />
            </IntroProvider>
          </ActivationProvider>
        </SplashProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

/**
 * 스플래시(흰 바탕)가 떠 있는 동안은 어두운 아이콘, 사라진 뒤에는 테마에 맞는 아이콘.
 * (RN 0.88은 edge-to-edge가 기본이라 상단 바가 상태바 아래까지 칠합니다.)
 */
function ThemedStatusBar() {
  const { colors } = useTheme();
  const { hidden } = useSplash();
  return <StatusBar barStyle={hidden ? colors.statusBar : 'dark-content'} />;
}

export default App;
