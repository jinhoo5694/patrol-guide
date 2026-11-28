import { ScrollView } from 'react-native';
import { useSplash } from '../app/splash';
import { TopBar } from '../components/TopBar';
import { appConfig } from '../config/app.config';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { HomeSection } from './home/HomeSections';
import { Screen } from './Screen';

/** S-01 홈 */
export function HomeScreen() {
  const { spacing } = useTheme();
  const splash = useSplash();
  return (
    <Screen>
      <TopBar title={ko.appName} large />
      <ScrollView
        // 첫 화면이 그려지면 스플래시를 숨깁니다.
        onLayout={splash.hide}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.xl }}
      >
        {appConfig.home.sections.map(section => (
          <HomeSection key={section.key} config={section} />
        ))}
      </ScrollView>
    </Screen>
  );
}
