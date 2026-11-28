import { useNavigation } from '@react-navigation/native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Icon, type IconName } from './Icon';

export interface TopBarAction {
  icon: IconName;
  label: string;
  onPress: () => void;
  /** 켜짐 상태 (예: 즐겨찾기됨) */
  active?: boolean;
}

/**
 * 상단 바 (화면 설계 5장). 뒤로, 제목, 검색, 추가 버튼.
 * 검색 버튼은 모든 화면에 둡니다 (화면 설계 1장 "검색은 어디서나").
 */
export function TopBar({
  title,
  showBack = false,
  showSearch = true,
  actions = [],
  large = false,
}: {
  title: string;
  showBack?: boolean;
  showSearch?: boolean;
  actions?: TopBarAction[];
  /** 탭 화면의 큰 제목 */
  large?: boolean;
}) {
  const theme = useTheme();
  const { colors, typography, spacing, touch } = theme;
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  const all: TopBarAction[] = [...actions];
  if (showSearch) {
    all.push({
      icon: 'search',
      label: ko.common.search,
      // 검색 화면(S-09)은 2차. 지금은 검색 탭(준비 중)으로 보냅니다.
      onPress: () => navigation.navigate('Tabs', { screen: 'Search' }),
    });
  }

  return (
    <View
      style={[
        styles.bar,
        {
          paddingTop: insets.top,
          backgroundColor: colors.surface,
          borderBottomColor: colors.border,
          paddingHorizontal: spacing.xs,
        },
      ]}
    >
      <View style={[styles.row, { minHeight: touch.min + spacing.sm }]}>
        {showBack ? (
          <IconButton
            icon="back"
            label={ko.common.back}
            onPress={() => navigation.goBack()}
          />
        ) : (
          <View style={{ width: spacing.md }} />
        )}
        <Text
          accessibilityRole="header"
          numberOfLines={2}
          style={[
            large ? typography.headline : typography.subtitle,
            styles.title,
            { color: colors.text },
          ]}
        >
          {title}
        </Text>
        {all.map(a => (
          <IconButton key={a.label} {...a} />
        ))}
      </View>
    </View>
  );
}

export function IconButton({ icon, label, onPress, active }: TopBarAction) {
  const { colors, touch, radius } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={
        active === undefined ? undefined : { selected: active }
      }
      hitSlop={4}
      style={({ pressed }) => [
        styles.iconButton,
        {
          width: touch.min,
          height: touch.min,
          borderRadius: radius.pill,
          backgroundColor: pressed ? colors.surfaceAlt : 'transparent',
        },
      ]}
    >
      <Icon name={icon} color={active ? colors.primary : colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    flex: 1,
    paddingHorizontal: 4,
  },
  iconButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
