import { ScrollView, Text, View } from 'react-native';
import { LevelBadge } from '../components/LevelBadge';
import { ListGroup, ListItem } from '../components/ListItem';
import { Markdown } from '../components/Markdown';
import { StatusView } from '../components/StatusView';
import { TopBar } from '../components/TopBar';
import { useContent } from '../content/ContentProvider';
import { formatDate } from '../content/selectors';
import type { RootScreenProps } from '../navigation/types';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Screen } from './Screen';

const UPDATE_SECTIONS = [
  { key: 'whatChanged', title: '무엇이 바뀌었나' },
  { key: 'cautions', title: '현장에서 조심할 점' },
] as const;

/**
 * S-08 소식 상세 (간단판). 변경됨 띠·홈 소식에서 들어올 곳이 필요해서 1차에 기본 형태만 넣었습니다.
 * 변경 전·후 나란히 보기 등은 2차에 다듬습니다.
 */
export function UpdateDetailScreen({
  navigation,
  route,
}: RootScreenProps<'UpdateDetail'>) {
  const { colors, typography, spacing } = useTheme();
  const { bundle } = useContent();
  const update = bundle.updates.find(u => u.id === route.params.updateId);

  if (!update) {
    return (
      <Screen>
        <TopBar title="" showBack />
        <StatusView title={ko.status.empty} />
      </Screen>
    );
  }

  const relatedRefs = bundle.categories.flatMap(c =>
    c.situations
      .filter(s => update.related.includes(s.path))
      .map(s => ({ s, c })),
  );

  return (
    <Screen>
      <TopBar title={ko.home.updatesTitle} showBack />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.xl }}
      >
        <View style={{ gap: spacing.sm }}>
          <LevelBadge level={update.level} />
          <Text
            accessibilityRole="header"
            style={[typography.headline, { color: colors.text }]}
          >
            {update.title}
          </Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            시행 {formatDate(update.effective)}
          </Text>
          {update.source ? (
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              출처: {update.source}
            </Text>
          ) : null}
        </View>
        {UPDATE_SECTIONS.filter(s => (update.sections[s.key] ?? '').trim()).map(
          s => (
            <View key={s.key} style={{ gap: spacing.sm }}>
              <Text
                accessibilityRole="header"
                style={[typography.title, { color: colors.text }]}
              >
                {s.title}
              </Text>
              <Markdown value={update.sections[s.key]} />
            </View>
          ),
        )}
        {relatedRefs.length > 0 ? (
          <View style={{ gap: spacing.sm }}>
            <Text
              accessibilityRole="header"
              style={[typography.title, { color: colors.text }]}
            >
              관련 상황
            </Text>
            <ListGroup>
              {relatedRefs.map(({ s, c }) => (
                <ListItem
                  key={s.id}
                  title={s.title}
                  meta={c.title}
                  onPress={() =>
                    navigation.navigate('SituationDetail', {
                      situationId: s.id,
                    })
                  }
                />
              ))}
            </ListGroup>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
