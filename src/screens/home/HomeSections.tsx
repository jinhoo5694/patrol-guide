import { useNavigation } from '@react-navigation/native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BaseDateLabel } from '../../components/BaseDateLabel';
import { ChangedBadge } from '../../components/ChangedMark';
import { Icon } from '../../components/Icon';
import { LevelBadge } from '../../components/LevelBadge';
import { ListGroup, ListItem } from '../../components/ListItem';
import { SectionHeader } from '../../components/SectionHeader';
import { StatusView } from '../../components/StatusView';
import { appConfig, type HomeSectionConfig } from '../../config/app.config';
import { useContent } from '../../content/ContentProvider';
import {
  activeUpdates,
  daysSince,
  formatDate,
  hasChanges,
  resolveSituations,
  visibleCategories,
  type SituationRef,
} from '../../content/selectors';
import { useFavorites, useRecents } from '../../storage/storage';
import { ko } from '../../strings/ko';
import { useTheme } from '../../theme';

/**
 * 홈 영역들 (화면 설계 S-01). 영역마다 독립된 부품이라
 * app.config.ts 의 home.sections 순서만 바꾸면 배치가 바뀝니다.
 * 보여 줄 내용이 없으면 null을 반환해 영역을 숨깁니다.
 */
export function HomeSection({ config }: { config: HomeSectionConfig }) {
  if (!config.visible) {
    return null;
  }
  switch (config.key) {
    case 'staleNotice':
      return <StaleNoticeSection />;
    case 'updates':
      return <UpdatesSection limit={config.limit ?? 3} />;
    case 'favorites':
      return <FavoritesSection limit={config.limit ?? 10} />;
    case 'categories':
      return <CategoriesSection />;
    case 'recents':
      return <RecentsSection limit={config.limit ?? 5} />;
    case 'baseDate':
      return <BaseDateLabel />;
  }
}

/** 1. 오래된 콘텐츠 안내: 마지막 확인 후 N일이 지났을 때만 */
function StaleNoticeSection() {
  const { lastCheckedAt } = useContent();
  const days = daysSince(lastCheckedAt);
  // 원격 저장소가 정해지기 전(내장 콘텐츠만 쓸 때)에는 확인할 곳이 없으므로 띄우지 않습니다.
  if (
    !appConfig.remote.baseUrl ||
    days === null ||
    days < appConfig.staleAfterDays
  ) {
    return null;
  }
  return (
    <StatusView
      inline
      tone="warning"
      icon="alert"
      title={ko.status.stale(days)}
    />
  );
}

/** 2. 최근 변경·이슈 */
function UpdatesSection({ limit }: { limit: number }) {
  const { bundle } = useContent();
  const navigation = useNavigation();
  const updates = activeUpdates(bundle).slice(0, limit);
  return (
    <View>
      <SectionHeader
        title={ko.home.updatesTitle}
        onSeeAll={() => navigation.navigate('Tabs', { screen: 'News' })}
      />
      {updates.length === 0 ? (
        <StatusView inline title={ko.home.noUpdates} />
      ) : (
        <ListGroup>
          {updates.map(u => (
            <ListItem
              key={u.id}
              title={u.title}
              meta={`시행 ${formatDate(u.effective)}`}
              marks={<LevelBadge level={u.level} />}
              onPress={() =>
                navigation.navigate('UpdateDetail', { updateId: u.id })
              }
            />
          ))}
        </ListGroup>
      )}
    </View>
  );
}

/** 3. 즐겨찾기: 가로 목록. 없으면 숨김 */
function FavoritesSection({ limit }: { limit: number }) {
  const { bundle } = useContent();
  const { favorites } = useFavorites();
  const refs = resolveSituations(bundle, favorites).slice(0, limit);
  if (refs.length === 0) {
    return null;
  }
  return (
    <View>
      <SectionHeader title={ko.home.favoritesTitle} />
      <SituationChips refs={refs} />
    </View>
  );
}

/** 4. 카테고리 */
function CategoriesSection() {
  const { bundle } = useContent();
  const navigation = useNavigation();
  const categories = visibleCategories(bundle);
  if (categories.length === 0) {
    return <StatusView inline icon="info" title={ko.status.empty} />;
  }
  return (
    <View>
      <SectionHeader
        title={ko.home.categoriesTitle}
        onSeeAll={() => navigation.navigate('CategoryList')}
      />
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
    </View>
  );
}

/** 5. 최근 본 항목. 없으면 숨김 */
function RecentsSection({ limit }: { limit: number }) {
  const { bundle } = useContent();
  const navigation = useNavigation();
  const { recents } = useRecents();
  const refs = resolveSituations(bundle, recents).slice(0, limit);
  if (refs.length === 0) {
    return null;
  }
  return (
    <View>
      <SectionHeader title={ko.home.recentsTitle} />
      <ListGroup>
        {refs.map(({ situation, category }) => (
          <ListItem
            key={situation.id}
            title={situation.title}
            meta={category.title}
            marks={hasChanges(bundle, situation) ? <ChangedBadge /> : undefined}
            onPress={() =>
              navigation.navigate('SituationDetail', {
                situationId: situation.id,
              })
            }
          />
        ))}
      </ListGroup>
    </View>
  );
}

/** 즐겨찾기 가로 목록의 카드 */
function SituationChips({ refs }: { refs: SituationRef[] }) {
  const { colors, typography, spacing, radius, touch } = useTheme();
  const navigation = useNavigation();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: spacing.sm, paddingRight: spacing.lg }}
    >
      {refs.map(({ situation, category }) => (
        <Pressable
          key={situation.id}
          accessibilityRole="button"
          onPress={() =>
            navigation.navigate('SituationDetail', {
              situationId: situation.id,
            })
          }
          style={({ pressed }) => [
            styles.favCard,
            {
              backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
              borderColor: colors.border,
              borderRadius: radius.lg,
              padding: spacing.md,
              minHeight: touch.min + spacing.xl,
              gap: spacing.xs,
            },
          ]}
        >
          <Icon name="starFilled" size={18} color={colors.primary} />
          <Text
            numberOfLines={3}
            style={[typography.bodyStrong, { color: colors.text }]}
          >
            {situation.title}
          </Text>
          <Text
            numberOfLines={1}
            style={[typography.caption, { color: colors.textSecondary }]}
          >
            {category.title}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  favCard: {
    width: 168,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
