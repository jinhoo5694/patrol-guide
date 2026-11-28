import { StyleSheet, Text, View } from 'react-native';
import { useContent } from '../content/ContentProvider';
import { daysSince, formatDate } from '../content/selectors';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Icon } from './Icon';

/** 콘텐츠 기준일 표시 (화면 설계 S-01 6번, S-11) */
export function BaseDateLabel() {
  const { colors, typography, spacing } = useTheme();
  const { manifest, origin, lastCheckedAt } = useContent();
  const days = daysSince(lastCheckedAt);
  const second =
    origin === 'bundled' && days === null
      ? ko.baseDate.bundled
      : ko.baseDate.lastChecked(days === 0 ? '오늘' : `${days}일 전`);
  return (
    <View
      style={[styles.row, { gap: spacing.sm, paddingVertical: spacing.md }]}
    >
      <Icon name="clock" size={18} color={colors.textSecondary} />
      <Text
        style={[
          typography.caption,
          styles.text,
          { color: colors.textSecondary },
        ]}
      >
        {ko.baseDate.label(formatDate(manifest.baseDate))} · {second}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flexShrink: 1,
  },
});
