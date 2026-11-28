import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { ChangedBanner } from '../components/ChangedMark';
import { Markdown } from '../components/Markdown';
import { NoticeCard } from '../components/NoticeCard';
import { StatusView } from '../components/StatusView';
import { TopBar } from '../components/TopBar';
import { appConfig, type SituationSectionConfig } from '../config/app.config';
import { useContent } from '../content/ContentProvider';
import {
  findSituation,
  formatDate,
  updatesForSituation,
} from '../content/selectors';
import type { Situation } from '../content/types';
import type { RootScreenProps } from '../navigation/types';
import { useFavorites, useRecents } from '../storage/storage';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Screen } from './Screen';

/** 내용이 있는 섹션만 (기능 설계 2.2: 빈 섹션은 보이지 않음) */
function sectionsWithContent(situation: Situation): SituationSectionConfig[] {
  return appConfig.situationSections.filter(s => {
    if (s.display === 'notices' && situation.notices.length > 0) {
      return true;
    }
    return (situation.sections[s.key] ?? '').trim().length > 0;
  });
}

/**
 * S-04 상황 상세 (A안: 한 페이지 + 상단 섹션 바로가기 칩).
 * 칩 줄은 스크롤해도 위에 붙어 있고, 누르면 그 섹션으로 이동합니다.
 */
export function SituationDetailScreen({
  navigation,
  route,
}: RootScreenProps<'SituationDetail'>) {
  const theme = useTheme();
  const { colors, typography, spacing, radius, touch } = theme;
  const { bundle } = useContent();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { addRecent } = useRecents();
  const { situationId } = route.params;
  const ref = findSituation(bundle, situationId);

  const scrollRef = useRef<ScrollViewInstance>(null);
  const sectionY = useRef<Record<string, number>>({});
  const [chipBarHeight, setChipBarHeight] = useState(0);

  useEffect(() => {
    if (ref) {
      addRecent(situationId);
    }
    // 화면에 들어올 때 한 번만 기록합니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [situationId]);

  if (!ref) {
    return (
      <Screen>
        <TopBar title="" showBack />
        <StatusView title={ko.situation.notFound} />
      </Screen>
    );
  }

  const { situation } = ref;
  const fav = isFavorite(situation.id);
  const sections = sectionsWithContent(situation);
  const related = updatesForSituation(bundle, situation);

  const jumpTo = (key: string) => {
    const y = sectionY.current[key];
    if (y !== undefined) {
      scrollRef.current?.scrollTo({
        y: Math.max(0, y - chipBarHeight),
        animated: true,
      });
    }
  };

  return (
    <Screen>
      <TopBar
        title={situation.title}
        showBack
        actions={[
          {
            icon: fav ? 'starFilled' : 'star',
            label: fav ? ko.situation.favoriteRemove : ko.situation.favoriteAdd,
            active: fav,
            onPress: () => toggleFavorite(situation.id),
          },
        ]}
      />
      <ScrollView
        ref={scrollRef}
        stickyHeaderIndices={[1]}
        contentContainerStyle={{ paddingBottom: spacing.xxl }}
      >
        {/* 0: 변경됨 띠 + 제목 영역 */}
        <View style={{ padding: spacing.lg, gap: spacing.md }}>
          {related.map(u => (
            <ChangedBanner
              key={u.id}
              update={u}
              onPress={() =>
                navigation.navigate('UpdateDetail', { updateId: u.id })
              }
            />
          ))}
          <View style={{ gap: spacing.xs }}>
            <Text
              accessibilityRole="header"
              style={[typography.headline, { color: colors.text }]}
            >
              {situation.title}
            </Text>
            {situation.summary ? (
              <Text style={[typography.body, { color: colors.textSecondary }]}>
                {situation.summary}
              </Text>
            ) : null}
          </View>
          {situation.tags.length > 0 ? (
            <View style={[styles.wrap, { gap: spacing.xs }]}>
              {situation.tags.map(tag => (
                <Text
                  key={tag}
                  style={[
                    typography.caption,
                    styles.tag,
                    {
                      color: colors.textSecondary,
                      backgroundColor: colors.surfaceAlt,
                      borderRadius: radius.sm,
                      paddingHorizontal: spacing.sm,
                    },
                  ]}
                >
                  #{tag}
                </Text>
              ))}
            </View>
          ) : null}
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {ko.situation.updated(formatDate(situation.updated))}
          </Text>
        </View>

        {/* 1: 섹션 바로가기 칩 (위에 붙음) */}
        <View
          onLayout={e => setChipBarHeight(e.nativeEvent.layout.height)}
          style={[
            styles.chipBar,
            {
              backgroundColor: colors.background,
              borderBottomColor: colors.border,
            },
          ]}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            accessibilityLabel={ko.situation.jumpTo}
            contentContainerStyle={{
              paddingHorizontal: spacing.lg,
              paddingVertical: spacing.sm,
              gap: spacing.sm,
            }}
          >
            {sections.map(s => (
              <Pressable
                key={s.key}
                onPress={() => jumpTo(s.key)}
                accessibilityRole="button"
                accessibilityLabel={`${s.title} ${ko.situation.jumpTo}`}
                style={({ pressed }) => [
                  styles.chip,
                  {
                    minHeight: touch.min - 4,
                    borderRadius: radius.pill,
                    paddingHorizontal: spacing.lg,
                    borderColor: colors.primary,
                    backgroundColor: pressed
                      ? colors.primarySoft
                      : colors.surface,
                  },
                ]}
              >
                <Text
                  style={[
                    typography.body,
                    styles.chipText,
                    { color: colors.primary },
                  ]}
                >
                  {s.title}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* 2~: 섹션 본문 */}
        {sections.map(s => (
          <View
            key={s.key}
            onLayout={e => {
              sectionY.current[s.key] = e.nativeEvent.layout.y;
            }}
            style={{
              paddingHorizontal: spacing.lg,
              paddingTop: spacing.xl,
              gap: spacing.md,
            }}
          >
            <Text
              accessibilityRole="header"
              style={[typography.title, { color: colors.text }]}
            >
              {s.title}
            </Text>
            <SectionBody config={s} situation={situation} />
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

function SectionBody({
  config,
  situation,
}: {
  config: SituationSectionConfig;
  situation: Situation;
}) {
  const { spacing } = useTheme();
  const text = situation.sections[config.key] ?? '';
  switch (config.display) {
    case 'notices':
      if (situation.notices.length > 0) {
        return (
          <View style={{ gap: spacing.md }}>
            {situation.notices.map((n, i) => (
              <NoticeCard key={i} notice={n} />
            ))}
          </View>
        );
      }
      return <Markdown value={text} />;
    case 'steps':
      return <Markdown value={text} variant="steps" />;
    case 'cards':
      return <Markdown value={text} variant="cards" />;
    case 'text':
      return <Markdown value={text} />;
  }
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tag: {
    paddingVertical: 2,
    overflow: 'hidden',
  },
  chipBar: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  chip: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontWeight: '600',
  },
});
