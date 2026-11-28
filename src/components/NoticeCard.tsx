import { StyleSheet, Text, View } from 'react-native';
import type { Notice } from '../content/types';
import { useTheme } from '../theme';

/**
 * 고지 멘트 카드 (기능 설계 2.3, 화면 설계 S-04).
 * 누구에게 하는 말인지 + 큰 글씨 멘트. 크게 보기(S-05)는 선택 기능이라 2차에 붙입니다.
 */
export function NoticeCard({ notice }: { notice: Notice }) {
  const { colors, typography, spacing, radius } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${notice.target}. ${notice.text}`}
      style={[
        styles.card,
        {
          backgroundColor: colors.noticeBackground,
          borderLeftColor: colors.noticeAccent,
          borderRadius: radius.md,
          padding: spacing.lg,
          gap: spacing.sm,
        },
      ]}
    >
      <Text
        style={[
          typography.caption,
          styles.target,
          { color: colors.noticeAccent },
        ]}
      >
        {notice.target}
      </Text>
      <Text selectable style={[typography.notice, { color: colors.text }]}>
        {notice.text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderLeftWidth: 5,
  },
  target: {
    fontWeight: '700',
  },
});
