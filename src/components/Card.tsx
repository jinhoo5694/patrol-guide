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

/** 경고·안내 상자 (핵심 유의 등) */
export function NoticeBox({
  children,
  tone = 'warning',
}: {
  children: ReactNode;
  tone?: 'warning' | 'info';
}) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View
      style={[
        styles.notice,
        {
          backgroundColor:
            tone === 'warning' ? colors.warningSoft : colors.primarySoft,
          borderLeftColor: tone === 'warning' ? colors.warning : colors.primary,
          borderRadius: radius.md,
          padding: spacing.md,
          gap: spacing.sm,
        },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  notice: {
    borderLeftWidth: 4,
  },
});
