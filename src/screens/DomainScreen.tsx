import { ScrollView } from 'react-native';
import { StatusView } from '../components/StatusView';
import { TopBar } from '../components/TopBar';
import { useContent } from '../content/ContentProvider';
import { findDomain } from '../content/selectors';
import type { RootScreenProps } from '../navigation/types';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { DomainHome } from './home/DomainHome';
import { Screen } from './Screen';

/** 분야가 여러 개일 때의 분야 홈 */
export function DomainScreen({ route }: RootScreenProps<'Domain'>) {
  const { spacing } = useTheme();
  const { bundle } = useContent();
  const domain = findDomain(bundle, route.params.domainId);
  return (
    <Screen>
      <TopBar title={domain?.title ?? ''} />
      {domain ? (
        <ScrollView contentContainerStyle={{ padding: spacing.lg }}>
          <DomainHome domain={domain} />
        </ScrollView>
      ) : (
        <StatusView title={ko.status.empty} />
      )}
    </Screen>
  );
}
