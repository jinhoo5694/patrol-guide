import { keepAll } from './keepAll';
import type { ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme';
import { Icon } from './Icon';

/** 흰 카드 (제목 선택) */
export function Card({
  title,
  children,
  style,
}: {
  title?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, radius, spacing, typography } = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.lg,
          gap: spacing.md,
        },
        style,
      ]}
    >
      {title ? (
        <Text
          accessibilityRole="header"
          style={[typography.subtitle, { color: colors.text }]}
        >
          {keepAll(title)}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

/**
 * 경고·안내 상자 (핵심 유의 등). KRDS 안내 상자처럼 연한 바탕 + 둥근 모서리 + 앞머리 아이콘.
 * (왼쪽 진한 띠는 쓰지 않습니다)
 */
export function NoticeBox({
  children,
  tone = 'warning',
}: {
  children: ReactNode;
  tone?: 'warning' | 'info';
}) {
  const { colors, radius, spacing } = useTheme();
  const warning = tone === 'warning';
  return (
    <View
      style={[
        styles.notice,
        {
          backgroundColor: warning ? colors.warningSoft : colors.primarySoft,
          borderRadius: radius.md,
          padding: spacing.md,
          gap: spacing.sm,
        },
      ]}
    >
      <View style={styles.noticeIcon}>
        <Icon
          name={warning ? 'alert' : 'info'}
          size={20}
          color={warning ? colors.warning : colors.primary}
          innerColor={warning ? colors.warningSoft : colors.primarySoft}
        />
      </View>
      <View style={[styles.flex, { gap: spacing.sm }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  notice: { flexDirection: 'row', alignItems: 'flex-start' },
  /** 첫 줄 글자 높이에 맞춤 */
  noticeIcon: { paddingTop: 2 },
  flex: { flex: 1 },
});
