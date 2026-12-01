import { ScrollView, Text } from 'react-native';
import { NoticeBox } from '../components/Card';
import { ListGroup, ListItem } from '../components/ListItem';
import { TopBar } from '../components/TopBar';
import { useContent } from '../content/ContentProvider';
import type { RootScreenProps } from '../navigation/types';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Screen } from './Screen';

/** 서류 전체 목록 */
export function AllFormsScreen({ navigation }: RootScreenProps<'AllForms'>) {
  const { colors, typography, spacing } = useTheme();
  const { bundle } = useContent();
  return (
    <Screen>
      <TopBar title={ko.form.allTitle(bundle.forms.length)} />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        <NoticeBox tone="info">
          <Text style={[typography.body, { color: colors.text }]}>
            {ko.form.allNotice}
          </Text>
        </NoticeBox>
        <ListGroup>
          {bundle.forms.map((f, i) => (
            <ListItem
              key={f.id}
              title={`${i + 1}. ${f.title}`}
              summary={[f.category, f.subtitle].filter(Boolean).join(' · ')}
              onPress={() => navigation.navigate('Form', { formId: f.id })}
            />
          ))}
        </ListGroup>
      </ScrollView>
    </Screen>
  );
}
