import { useNavigation } from '@react-navigation/native';
import { ScrollView } from 'react-native';
import { useSplash } from '../app/splash';
import { AppHeader } from '../components/AppHeader';
import { ListGroup, ListItem } from '../components/ListItem';
import { StatusView } from '../components/StatusView';
import { useContent } from '../content/ContentProvider';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { DomainHome } from './home/DomainHome';
import { Screen } from './Screen';

/**
 * 홈 (1단계). 분야가 하나면 바로 그 분야의 유형을 보여 주고,
 * 여러 개면 분야 목록을 먼저 보여 줍니다 (향후 음주운전·화재·보호조치 등).
 */
export function HomeScreen() {
  const { spacing } = useTheme();
  const splash = useSplash();
  const { bundle } = useContent();
  const navigation = useNavigation();
  const { domains } = bundle;

  return (
    <Screen>
      <AppHeader />
      <ScrollView
        // 첫 화면이 그려지면 스플래시를 숨깁니다.
        onLayout={splash.hide}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        {domains.length === 0 ? <StatusView title={ko.status.empty} /> : null}
        {domains.length === 1 ? <DomainHome domain={domains[0]} /> : null}
        {domains.length > 1 ? (
          <ListGroup>
            {domains.map(d => (
              <ListItem
                key={d.id}
                title={d.title}
                summary={d.subtitle}
                onPress={() =>
                  navigation.navigate('Domain', { domainId: d.id })
                }
              />
            ))}
          </ListGroup>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
