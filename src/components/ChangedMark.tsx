import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Update } from '../content/types';
import { appConfig } from '../config/app.config';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Icon } from './Icon';
import { LevelBadge, toneColors } from './LevelBadge';

/** 상황 목록의 작은 "변경됨" 표시 (기능 설계 3.3) */
export function ChangedBadge() {
  const { colors, typography, radius, spacing } = useTheme();
  return (
    <View
      style={[
        styles.badge,
        {
          borderColor: colors.danger,
          borderRadius: radius.sm,
          paddingHorizontal: spacing.xs + 2,
        },
      ]}
    >
      <Icon name="alert" size={14} color={colors.danger} />
      <Text
        style={[typography.caption, styles.badgeText, { color: colors.danger }]}
      >
        {ko.changed.badge}
      </Text>
    </View>
  );
}

/**
 * 상황 상세 맨 위 "변경됨" 띠 (화면 설계 S-04 2번).
 * 중요도, 소식 제목을 보여 주고 누르면 소식 상세로 갑니다.
 */
export function ChangedBanner({
  update,
  onPress,
}: {
  update: Update;
  onPress: () => void;
}) {
  const { colors, typography, spacing, radius, touch } = useTheme();
  const tone =
    appConfig.updateLevels.find(l => l.key === update.level)?.tone ?? 'info';
  const { fg, bg } = toneColors(tone, colors);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityHint={ko.changed.bannerHint}
      style={({ pressed }) => [
        styles.banner,
        {
          backgroundColor: bg,
          borderLeftColor: fg,
          borderRadius: radius.md,
          padding: spacing.md,
          gap: spacing.sm,
          minHeight: touch.min,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <View style={[styles.bannerBody, { gap: spacing.xs }]}>
        <View style={[styles.row, { gap: spacing.sm }]}>
          <LevelBadge level={update.level} />
          <Text style={[typography.caption, styles.bold, { color: fg }]}>
            {ko.changed.badge}
          </Text>
        </View>
        <Text style={[typography.bodyStrong, { color: colors.text }]}>
          {update.title}
        </Text>
      </View>
      <Icon name="chevronRight" color={colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    alignSelf: 'flex-start',
    gap: 2,
  },
  badgeText: {
    fontWeight: '700',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderLeftWidth: 4,
  },
  bannerBody: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  bold: {
    fontWeight: '700',
  },
});
