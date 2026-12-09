import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ko } from '../../strings/ko';
import { useTheme } from '../../theme';
import { Icon, type IconName } from '../Icon';
import { keepAll } from '../keepAll';

/**
 * KRDS 기본 형태: 제목 + 구분선 목록, 접기. 상자·그림자 없이 선으로만 나눕니다.
 */

/** 구역 제목 (heading-small 19) */
export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const { colors, typography, spacing } = useTheme();
  return (
    <View style={{ paddingTop: spacing.xl }}>
      <Text
        accessibilityRole="header"
        style={[
          typography.title,
          {
            color: colors.text,
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.sm,
          },
        ]}
      >
        {keepAll(title)}
      </Text>
      <View style={[styles.list, { borderColor: colors.border }]}>
        {children}
      </View>
    </View>
  );
}

/** 목록 한 줄: 글자 (+ 아래 작은 글씨) + 오른쪽 꺾쇠. 터치 높이 56 */
export function ListRow({
  label,
  sub,
  onPress,
  icon,
  iconColor,
  last = false,
  accessibilityLabel,
}: {
  label: string;
  /** 제목 아래 보조 한 줄 */
  sub?: string;
  onPress: () => void;
  icon?: IconName;
  iconColor?: string;
  last?: boolean;
  accessibilityLabel?: string;
}) {
  const { colors, typography, spacing, touch } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        accessibilityLabel ?? (sub ? `${label}, ${sub}` : label)
      }
      style={({ pressed }) => [
        styles.row,
        {
          minHeight: touch.min + spacing.sm,
          paddingHorizontal: spacing.lg,
          gap: spacing.md,
          backgroundColor: pressed ? colors.surfaceAlt : colors.background,
          borderBottomColor: last ? 'transparent' : colors.border,
        },
      ]}
    >
      {icon ? (
        <Icon
          name={icon}
          size={20}
          color={iconColor ?? colors.textSecondary}
          innerColor={colors.background}
        />
      ) : null}
      {sub ? (
        <View style={[styles.flex, { paddingVertical: spacing.sm }]}>
          <Text style={[typography.label, { color: colors.text }]}>
            {keepAll(label)}
          </Text>
          <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>
            {keepAll(sub)}
          </Text>
        </View>
      ) : (
        <Text style={[typography.label, styles.flex, { color: colors.text }]}>
          {keepAll(label)}
        </Text>
      )}
      <Icon name="chevronRight" size={20} color={colors.textSecondary} />
    </Pressable>
  );
}

/** 접기 (KRDS accordion): 제목 줄을 누르면 내용이 펼쳐집니다. */
export function Accordion({
  title,
  children,
  flush = false,
}: {
  title: string;
  children: ReactNode;
  /** 바로 위에 선이 있을 때 윗선을 겹쳐 그리지 않음 */
  flush?: boolean;
}) {
  const { colors, typography, spacing, touch } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View
      style={[
        styles.list,
        flush && styles.noTop,
        { borderColor: colors.border },
      ]}
    >
      <Pressable
        onPress={() => setOpen(o => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={open ? ko.a11y.collapse : ko.a11y.expand}
        style={({ pressed }) => [
          styles.row,
          {
            minHeight: touch.min + spacing.sm,
            paddingHorizontal: spacing.lg,
            gap: spacing.md,
            backgroundColor: pressed ? colors.surfaceAlt : colors.background,
            borderBottomColor: open ? colors.border : 'transparent',
          },
        ]}
      >
        <Text
          style={[typography.subtitle, styles.flex, { color: colors.text }]}
        >
          {keepAll(title)}
        </Text>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <Icon name="chevronDown" size={20} color={colors.textSecondary} />
        </View>
      </Pressable>
      {open ? (
        <View
          style={{
            padding: spacing.lg,
            gap: spacing.md,
            backgroundColor: colors.surfaceAlt,
          }}
        >
          {children}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  noTop: { borderTopWidth: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
