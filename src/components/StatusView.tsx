import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';
import { Icon, type IconName } from './Icon';

/**
 * 상태 화면 (화면 설계 S-12): 빈 화면, 오류, 오래된 콘텐츠, 준비 중 등.
 * `inline`이면 화면 일부에 들어가는 띠 모양으로 보여 줍니다.
 */
export function StatusView({
  icon = 'info',
  title,
  body,
  actionLabel,
  onAction,
  inline = false,
  tone = 'neutral',
}: {
  icon?: IconName;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  inline?: boolean;
  tone?: 'neutral' | 'warning';
}) {
  const { colors, typography, spacing, radius, touch } = useTheme();
  const fg = tone === 'warning' ? colors.warning : colors.textSecondary;
  const bg = tone === 'warning' ? colors.warningSoft : colors.surface;
  return (
    <View
      accessibilityRole={tone === 'warning' ? 'alert' : undefined}
      style={[
        inline ? styles.inline : styles.full,
        inline && {
          backgroundColor: bg,
          borderRadius: radius.md,
          padding: spacing.md,
        },
        { gap: spacing.sm },
      ]}
    >
      <Icon name={icon} size={inline ? 22 : 40} color={fg} />
      <View style={inline ? styles.inlineBody : styles.center}>
        <Text
          style={[
            inline ? typography.bodyStrong : typography.subtitle,
            { color: colors.text },
            inline ? styles.left : styles.centerText,
          ]}
        >
          {title}
        </Text>
        {body ? (
          <Text
            style={[
              typography.body,
              { color: colors.textSecondary },
              inline ? styles.left : styles.centerText,
            ]}
          >
            {body}
          </Text>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.action,
            {
              minHeight: touch.min,
              borderRadius: radius.md,
              paddingHorizontal: spacing.lg,
              backgroundColor: pressed ? colors.primarySoft : 'transparent',
              borderColor: colors.primary,
            },
          ]}
        >
          <Text style={[typography.bodyStrong, { color: colors.primary }]}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  full: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  center: {
    alignItems: 'center',
    gap: 4,
  },
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  inlineBody: {
    flex: 1,
    minWidth: 160,
    gap: 2,
  },
  left: { textAlign: 'left' },
  centerText: { textAlign: 'center' },
  action: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
