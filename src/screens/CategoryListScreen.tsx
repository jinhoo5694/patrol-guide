import { ScrollView } from 'react-native';
import { ChangedBadge } from '../components/ChangedMark';
import { ListGroup, ListItem } from '../components/ListItem';
import { StatusView } from '../components/StatusView';
import { TopBar } from '../components/TopBar';
import { useContent } from '../content/ContentProvider';
import { hasChanges, visibleCategories } from '../content/selectors';
import type { RootScreenProps } from '../navigation/types';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Screen } from './Screen';

/** S-02 카테고리 목록 */
export function CategoryListScreen({
  navigation,
}: RootScreenProps<'CategoryList'>) {
  const { spacing } = useTheme();
  const { bundle } = useContent();
  const categories = visibleCategories(bundle);
  return (
    <Screen>
      <TopBar title={ko.categoryList.title} showBack />
      {categories.length === 0 ? (
        <StatusView title={ko.status.empty} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: spacing.lg }}>
          <ListGroup>
            {categories.map(c => (
              <ListItem
                key={c.id}
                title={c.title}
                summary={c.summary || undefined}
                meta={ko.categoryList.situationCount(c.situations.length)}
                marks={
                  c.situations.some(s => hasChanges(bundle, s)) ? (
                    <ChangedBadge />
                  ) : undefined
                }
                onPress={() =>
                  navigation.navigate('SituationList', { categoryId: c.id })
                }
              />
            ))}
          </ListGroup>
        </ScrollView>
      )}
    </Screen>
  );
}
