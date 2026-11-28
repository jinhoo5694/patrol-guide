import { ScrollView, Text } from 'react-native';
import { ChangedBadge } from '../components/ChangedMark';
import { Icon } from '../components/Icon';
import { ListGroup, ListItem } from '../components/ListItem';
import { StatusView } from '../components/StatusView';
import { TopBar } from '../components/TopBar';
import { useContent } from '../content/ContentProvider';
import { findCategory, hasChanges } from '../content/selectors';
import type { RootScreenProps } from '../navigation/types';
import { useFavorites } from '../storage/storage';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Screen } from './Screen';

/** S-03 상황 목록. 정렬은 파일 이름 앞 숫자 순서 (콘텐츠 스크립트가 정렬해 둠) */
export function SituationListScreen({
  navigation,
  route,
}: RootScreenProps<'SituationList'>) {
  const { colors, typography, spacing } = useTheme();
  const { bundle } = useContent();
  const { isFavorite } = useFavorites();
  const category = findCategory(bundle, route.params.categoryId);

  if (!category) {
    return (
      <Screen>
        <TopBar title="" showBack />
        <StatusView title={ko.status.empty} />
      </Screen>
    );
  }

  return (
    <Screen>
      <TopBar title={category.title} showBack />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        {category.description ? (
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            {category.description}
          </Text>
        ) : null}
        <ListGroup>
          {category.situations.map(s => {
            const changed = hasChanges(bundle, s);
            const fav = isFavorite(s.id);
            return (
              <ListItem
                key={s.id}
                title={s.title}
                summary={s.summary}
                marks={
                  changed || fav ? (
                    <>
                      {changed ? <ChangedBadge /> : null}
                      {fav ? (
                        <Icon
                          name="starFilled"
                          size={16}
                          color={colors.primary}
                        />
                      ) : null}
                    </>
                  ) : undefined
                }
                onPress={() =>
                  navigation.navigate('SituationDetail', { situationId: s.id })
                }
              />
            );
          })}
        </ListGroup>
      </ScrollView>
    </Screen>
  );
}
