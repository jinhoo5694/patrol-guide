import { keepAll } from './keepAll';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';
import { Icon } from './Icon';

/**
 * 목록 항목 (화면 설계 5장): 제목, 요약, 표시들.
 * S-02, S-03, S-07, S-09, S-10 에서 같이 씁니다.
 */
export function ListItem({
  title,
  summary,
  meta,
  marks,
  onPress,
  accessibilityLabel,
}: {
  title: string;
  summary?: string;
  /** 요약 아래 작은 글씨 (예: "상황 3개") */
  meta?: string;
  /** 제목 위에 붙는 표시 (변경됨, 중요도, 즐겨찾기 등) */
  marks?: ReactNode;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  const { colors, typography, spacing, touch } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.item,
        {
          backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          minHeight: touch.min + spacing.lg,
          gap: spacing.md,
        },
      ]}
    >
      <View style={[styles.body, { gap: spacing.xs }]}>
        {marks ? (
          <View style={[styles.marks, { gap: spacing.xs }]}>{marks}</View>
        ) : null}
        <Text style={[typography.bodyStrong, { color: colors.text }]}>
          {keepAll(title)}
        </Text>
        {summary ? (
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            {summary}
          </Text>
        ) : null}
        {meta ? (
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {meta}
          </Text>
        ) : null}
      </View>
      <Icon name="chevronRight" color={colors.textSecondary} />
    </Pressable>
  );
}

/** 목록 항목 사이 구분선이 있는 묶음 */
export function ListGroup({ children }: { children: ReactNode }) {
  const { colors, radius } = useTheme();
  const items = Array.isArray(children) ? children.filter(Boolean) : [children];
  return (
    <View
      style={[
        styles.group,
        {
          borderRadius: radius.lg,
          borderColor: colors.border,
          backgroundColor: colors.surface,
        },
      ]}
    >
      {items.map((child, i) => (
        <View
          key={i}
          style={
            i > 0
              ? {
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: colors.border,
                }
              : undefined
          }
        >
          {child}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  item: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  body: {
    flex: 1,
  },
  marks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  group: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
});
