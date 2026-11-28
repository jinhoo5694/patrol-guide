import { StyleSheet, Text, View } from 'react-native';
import { appConfig, type LevelTone } from '../config/app.config';
import { ko } from '../strings/ko';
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
 * 중요도 표시 (화면 설계 5장). 색만으로 구분하지 않고 아이콘 + 글자를 함께 씁니다.
 */
export function LevelBadge({ level }: { level: string }) {
  const { colors, typography, radius, spacing } = useTheme();
  const config = appConfig.updateLevels.find(l => l.key === level);
  const tone = config?.tone ?? 'info';
  const label = config?.label ?? level;
  const { fg, bg } = toneColors(tone, colors);
  return (
    <View
      accessible
      accessibilityLabel={ko.a11y.level(label)}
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
      <Icon name={toneIcon[tone]} size={16} color={fg} />
      <Text style={[typography.caption, styles.text, { color: fg }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingVertical: 2,
  },
  text: {
    fontWeight: '700',
  },
});
