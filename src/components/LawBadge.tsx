import { StyleSheet, Text, View } from 'react-native';
import { appConfig, type LevelTone } from '../config/app.config';
import { useTheme, type ColorTokens } from '../theme';
import { Icon, type IconName } from './Icon';

export function toneColors(tone: LevelTone, colors: ColorTokens) {
  switch (tone) {
    case 'danger':
      return { fg: colors.danger, bg: colors.dangerSoft };
    case 'warning':
      return { fg: colors.warning, bg: colors.warningSoft };
    case 'info':
      return { fg: colors.primary, bg: colors.primarySoft };
  }
}

const toneIcon: Record<LevelTone, IconName> = {
  danger: 'alert',
  warning: 'alert',
  info: 'info',
};

/**
 * 처벌 배지: 형사(빨강) / 과태료(노랑) / 안내(파랑).
 * 색만으로 구분하지 않도록 아이콘과 글자를 함께 씁니다.
 */
export function LawBadge({
  badge,
  text,
}: {
  badge: 'criminal' | 'fine' | 'info';
  text: string;
}) {
  const { colors, typography, radius, spacing } = useTheme();
  const tone = appConfig.lawBadgeTones[badge];
  const { fg, bg } = toneColors(tone, colors);
  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: bg,
          borderRadius: radius.sm,
          paddingHorizontal: spacing.sm,
          gap: spacing.xs,
        },
      ]}
    >
      <Icon name={toneIcon[tone]} size={15} color={fg} />
      <Text style={[typography.caption, styles.text, { color: fg }]}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingVertical: 3,
    maxWidth: '100%',
  },
  text: {
    fontWeight: '700',
    flexShrink: 1,
  },
});
