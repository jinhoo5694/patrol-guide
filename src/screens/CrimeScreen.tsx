import { keepAll } from '../components/keepAll';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card, NoticeBox } from '../components/Card';
import { Icon } from '../components/Icon';
import { LawBadge } from '../components/LawBadge';
import { Markdown } from '../components/Markdown';
import { RichText } from '../components/RichText';
import { StatusView } from '../components/StatusView';
import { TopBar } from '../components/TopBar';
import { useContent } from '../content/ContentProvider';
import { findCrime } from '../content/selectors';
import type { Crime, TrackKey } from '../content/types';
import type { RootScreenProps } from '../navigation/types';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Screen } from './Screen';

/**
 * 유형 상세 (2단계): 핵심 유의 + 탭 3개
 * 가. 미접수 시 / 나. 접수 시 → (현장 조치 순서) + 서류 목록
 * 다. 처벌 법령 및 고려사항 → 법령 카드
 */
export function CrimeScreen({ navigation, route }: RootScreenProps<'Crime'>) {
  const { spacing } = useTheme();
  const { bundle } = useContent();
  const ref = findCrime(bundle, route.params.crimeId);
  const [tab, setTab] = useState<TrackKey>(route.params.tab ?? 'unfiled');

  if (!ref) {
    return (
      <Screen>
        <TopBar title="" />
        <StatusView title={ko.crime.notFound} />
      </Screen>
    );
  }
  const { crime, domain } = ref;
  const openForm = (formId: string) => navigation.navigate('Form', { formId });

  return (
    <Screen>
      <TopBar title={crime.title} />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        {crime.alert ? (
          <NoticeBox>
            <RichText text={crime.alert} />
          </NoticeBox>
        ) : null}
        <Tabs labels={domain.tabs} value={tab} onChange={setTab} />
        {tab === 'laws' ? (
          <Laws crime={crime} onOpenForm={openForm} />
        ) : (
          <TrackView crime={crime} track={tab} onOpenForm={openForm} />
        )}
      </ScrollView>
    </Screen>
  );
}

function Tabs({
  labels,
  value,
  onChange,
}: {
  labels: { key: TrackKey; label: string }[];
  value: TrackKey;
  onChange: (k: TrackKey) => void;
}) {
  const { colors, typography, spacing, radius, touch } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.tabs,
        {
          backgroundColor: colors.surfaceAlt,
          borderRadius: radius.md,
          padding: spacing.xs,
          gap: spacing.xs,
        },
      ]}
    >
      {labels.map(t => {
        const active = t.key === value;
        return (
          <Pressable
            key={t.key}
            onPress={() => onChange(t.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[
              styles.tab,
              {
                minHeight: touch.min + spacing.sm,
                borderRadius: radius.md - 2,
                backgroundColor: active ? colors.surface : colors.surfaceAlt,
                borderColor: active ? colors.primary : colors.surfaceAlt,
                paddingHorizontal: spacing.xs,
              },
            ]}
          >
            <Text
              maxFontSizeMultiplier={1.3}
              style={[
                typography.caption,
                styles.tabText,
                { color: active ? colors.primary : colors.textSecondary },
              ]}
            >
              {keepAll(t.label)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function TrackView({
  crime,
  track,
  onOpenForm,
}: {
  crime: Crime;
  track: 'unfiled' | 'filed';
  onOpenForm: (id: string) => void;
}) {
  const { colors, typography, spacing, radius, touch } = useTheme();
  const t = crime[track];
  return (
    <View style={{ gap: spacing.md }}>
      {/* 현장 조치 순서: 내용이 있을 때만 (형의 기획서와 확인 중) */}
      {t.steps.trim() ? (
        <Card title={ko.crime.stepsTitle}>
          <Markdown value={t.steps} variant="steps" />
        </Card>
      ) : null}
      {t.docs.map((d, i) => (
        <Pressable
          key={`${d.form}-${i}`}
          onPress={() => onOpenForm(d.form)}
          accessibilityRole="button"
          accessibilityLabel={`${i + 1}. ${d.title}. ${d.sub}. ${
            ko.crime.openForm
          }`}
          style={({ pressed }) => [
            styles.doc,
            {
              backgroundColor: pressed ? colors.primarySoft : colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
              padding: spacing.md,
              gap: spacing.md,
              minHeight: touch.min + spacing.lg,
            },
          ]}
        >
          <View
            style={[
              styles.seq,
              { backgroundColor: colors.primary, borderRadius: radius.sm },
            ]}
          >
            <Text
              maxFontSizeMultiplier={1.4}
              style={[typography.bodyStrong, { color: colors.onPrimary }]}
            >
              {i + 1}
            </Text>
          </View>
          <View style={[styles.flex, styles.gap2]}>
            <Text style={[typography.bodyStrong, { color: colors.text }]}>
              {keepAll(d.title)}
            </Text>
            {d.sub ? (
              <Text
                style={[typography.caption, { color: colors.textSecondary }]}
              >
                {d.sub}
              </Text>
            ) : null}
          </View>
          <Text
            style={[
              typography.caption,
              styles.pill,
              {
                color: colors.primary,
                backgroundColor: colors.primarySoft,
                borderRadius: radius.sm,
                paddingHorizontal: spacing.sm,
              },
            ]}
          >
            {ko.crime.openForm}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function Laws({
  crime,
  onOpenForm,
}: {
  crime: Crime;
  onOpenForm: (id: string) => void;
}) {
  const { colors, typography, spacing, touch } = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      {crime.laws.map((l, i) => (
        <Card key={i}>
          <View style={{ gap: spacing.sm }}>
            <Text style={[typography.bodyStrong, { color: colors.text }]}>
              {keepAll(l.name)}
            </Text>
            <LawBadge badge={l.badge} text={l.badgeText} />
          </View>
          <Text
            selectable
            style={[typography.caption, styles.bold, { color: colors.primary }]}
          >
            {l.statute}
          </Text>
          <Text selectable style={[typography.body, { color: colors.text }]}>
            {l.tip}
          </Text>
          {l.note ? (
            <Text
              selectable
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              {l.note}
            </Text>
          ) : null}
          {l.form ? (
            <Pressable
              onPress={() => onOpenForm(l.form)}
              accessibilityRole="button"
              style={[styles.row, { minHeight: touch.min, gap: spacing.xs }]}
            >
              <Icon name="document" size={20} color={colors.primary} />
              <Text
                style={[
                  typography.body,
                  styles.bold,
                  { color: colors.primary },
                ]}
              >
                {ko.crime.lawFormLink}
              </Text>
            </Pressable>
          ) : null}
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  bold: { fontWeight: '700' },
  tabs: { flexDirection: 'row' },
  gap2: { gap: 2 },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  tabText: { fontWeight: '700', textAlign: 'center' },
  doc: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  seq: {
    minWidth: 30,
    minHeight: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    fontWeight: '700',
    paddingVertical: 4,
    overflow: 'hidden',
  },
});
