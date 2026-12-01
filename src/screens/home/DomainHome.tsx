import { keepAll } from '../../components/keepAll';
import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Card, NoticeBox } from '../../components/Card';
import { Icon } from '../../components/Icon';
import { RichText, inline } from '../../components/RichText';
import { useContent } from '../../content/ContentProvider';
import { alertBody, recentAmendments } from '../../content/selectors';
import type { Domain } from '../../content/types';
import { ko } from '../../strings/ko';
import { useTheme } from '../../theme';

/**
 * 분야 홈 (docs/05-direction-v2.md 2장 1단계):
 * 6대 원칙(접이식) → 유형 선택 → 최근 개정 띠 → 빠른 도구
 */
export function DomainHome({ domain }: { domain: Domain }) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.lg }}>
      <Principles domain={domain} />
      <CrimeGrid domain={domain} />
      <Amendments domain={domain} />
      <QuickTools />
    </View>
  );
}

/** 글자를 크게 키우면(1.6배 이상) 2열 격자를 1열로 바꿉니다. */
function useOneColumn(): boolean {
  return useWindowDimensions().fontScale >= 1.6;
}

function Principles({ domain }: { domain: Domain }) {
  const { colors, typography, spacing, radius, touch } = useTheme();
  const [open, setOpen] = useState(false);
  if (domain.principles.length === 0) {
    return null;
  }
  return (
    <Card>
      <Pressable
        onPress={() => setOpen(o => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={open ? ko.a11y.collapse : ko.a11y.expand}
        style={[styles.row, { gap: spacing.md, minHeight: touch.min }]}
      >
        <View style={styles.flex}>
          <Text style={[typography.subtitle, { color: colors.text }]}>
            {keepAll(domain.principlesTitle)}
          </Text>
          {domain.principlesSummary ? (
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              {domain.principlesSummary}
            </Text>
          ) : null}
        </View>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <Icon name="chevronDown" color={colors.primary} />
        </View>
      </Pressable>
      {open ? (
        <View
          style={{
            gap: spacing.md,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: colors.border,
            paddingTop: spacing.md,
          }}
        >
          {domain.principlesIntro ? (
            <RichText
              text={domain.principlesIntro}
              style={{ color: colors.textSecondary }}
            />
          ) : null}
          {domain.principles.map((p, i) => (
            <View key={i} style={[styles.row, styles.top, { gap: spacing.md }]}>
              <View
                style={[
                  styles.num,
                  {
                    backgroundColor: colors.primary,
                    borderRadius: radius.pill,
                  },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={1.4}
                  style={[
                    typography.caption,
                    styles.bold,
                    { color: colors.onPrimary },
                  ]}
                >
                  {i + 1}
                </Text>
              </View>
              <Text
                selectable
                style={[typography.body, styles.flex, { color: colors.text }]}
              >
                <Text style={styles.bold}>{p.title}</Text> {p.text}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

function CrimeGrid({ domain }: { domain: Domain }) {
  const { colors, typography, spacing, radius } = useTheme();
  const oneColumn = useOneColumn();
  const navigation = useNavigation();
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={[styles.row, styles.wrap, { gap: spacing.sm }]}>
        <Text
          style={[
            typography.caption,
            styles.bold,
            styles.stepLabel,
            { color: colors.textSecondary },
          ]}
        >
          {ko.home.stepLabel}
        </Text>
        <Text
          style={[
            typography.caption,
            styles.bold,
            { color: colors.textSecondary },
          ]}
        >
          {ko.header.lawBase(domain.lawBase)}
        </Text>
      </View>
      <View style={[styles.grid, { gap: spacing.md }]}>
        {domain.crimes.map(c => (
          <Pressable
            key={c.id}
            onPress={() => navigation.navigate('Crime', { crimeId: c.id })}
            accessibilityRole="button"
            accessibilityLabel={`${c.label}. ${c.hint.join(', ')}`}
            style={({ pressed }) => [
              oneColumn ? styles.full : styles.half,
              styles.crime,
              {
                backgroundColor: pressed ? colors.primarySoft : colors.surface,
                borderColor: colors.border,
                borderRadius: radius.lg,
                padding: spacing.md,
                gap: spacing.sm,
              },
            ]}
          >
            <Text
              style={[
                typography.caption,
                styles.bold,
                styles.tag,
                {
                  color: colors.primary,
                  backgroundColor: colors.primarySoft,
                  borderRadius: radius.sm,
                  paddingHorizontal: spacing.sm,
                },
              ]}
            >
              {keepAll(c.label)}
            </Text>
            <Text style={[typography.title, { color: colors.text }]}>
              {keepAll(c.name)}
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              {keepAll(c.hint.join('\n'))}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** 최근 개정 띠: 핵심 유의 중 개정·시행·폐지·상향을 말하는 것 */
function Amendments({ domain }: { domain: Domain }) {
  const { colors, typography, spacing, touch } = useTheme();
  const navigation = useNavigation();
  const list = recentAmendments(domain);
  if (list.length === 0) {
    return null;
  }
  return (
    <NoticeBox>
      <View style={[styles.row, { gap: spacing.xs }]}>
        <Icon name="alert" size={18} color={colors.warning} />
        <Text style={[typography.bodyStrong, { color: colors.warning }]}>
          {ko.home.amendmentsTitle}
        </Text>
      </View>
      {list.map(c => (
        <Pressable
          key={c.id}
          onPress={() => navigation.navigate('Crime', { crimeId: c.id })}
          accessibilityRole="button"
          style={[styles.row, { gap: spacing.sm, minHeight: touch.min }]}
        >
          <Text
            numberOfLines={3}
            style={[typography.body, styles.flex, { color: colors.text }]}
          >
            <Text style={styles.bold}>{c.name} · </Text>
            {inline(alertBody(c.alert))}
          </Text>
          <Icon name="chevronRight" size={20} color={colors.textSecondary} />
        </Pressable>
      ))}
    </NoticeBox>
  );
}

function QuickTools() {
  const { colors, typography, spacing, radius, touch } = useTheme();
  const oneColumn = useOneColumn();
  const navigation = useNavigation();
  const { bundle } = useContent();
  const tools = [
    {
      label: ko.home.toolCompare,
      go: () => navigation.navigate('Tabs', { screen: 'Compare' }),
    },
    {
      label: ko.home.toolCalc,
      go: () => navigation.navigate('Tabs', { screen: 'Calculator' }),
    },
    {
      label: ko.home.toolRights,
      go: () => navigation.navigate('Tabs', { screen: 'Rights' }),
    },
    {
      label: ko.home.toolAllForms(bundle.forms.length),
      go: () => navigation.navigate('AllForms'),
    },
  ];
  return (
    <Card title={ko.home.toolsTitle}>
      <View style={[styles.grid, { gap: spacing.sm }]}>
        {tools.map(t => (
          <Pressable
            key={t.label}
            onPress={t.go}
            accessibilityRole="button"
            style={({ pressed }) => [
              oneColumn ? styles.full : styles.half,
              styles.tool,
              {
                backgroundColor: pressed
                  ? colors.surfaceAlt
                  : colors.primarySoft,
                borderRadius: radius.md,
                minHeight: touch.min + spacing.sm,
                padding: spacing.sm,
              },
            ]}
          >
            <Text
              style={[
                typography.body,
                styles.bold,
                styles.center,
                { color: colors.primary },
              ]}
            >
              {keepAll(t.label)}
            </Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  top: { alignItems: 'flex-start' },
  wrap: { flexWrap: 'wrap' },
  bold: { fontWeight: '700' },
  center: { textAlign: 'center' },
  num: {
    minWidth: 24,
    minHeight: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  // 글자가 커지면 법령 기준이 다음 줄로 내려가도록
  stepLabel: { flexGrow: 1, flexBasis: '60%' },
  half: { flexGrow: 1, flexBasis: '45%' },
  full: { flexGrow: 1, flexBasis: '100%' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  crime: {
    minHeight: 120,
    borderWidth: 1,
  },
  tag: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
    overflow: 'hidden',
  },
  tool: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
