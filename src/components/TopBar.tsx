import { keepAll } from './keepAll';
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
}

/**
 * 하위 화면의 상단 바 (뒤로, 제목, 검색). 탭 화면은 AppHeader를 씁니다.
 * 경찰청 파랑 바탕에 흰 글자.
 */
export function TopBar({
  title,
  showSearch = true,
  actions = [],
}: {
  title: string;
  showSearch?: boolean;
  actions?: TopBarAction[];
}) {
  const { colors, typography, spacing, touch } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  const all: TopBarAction[] = [...actions];
  if (showSearch) {
    all.push({
      icon: 'search',
      label: ko.common.search,
      onPress: () => navigation.navigate('Search'),
    });
  }

  return (
    <View
      style={{
        paddingTop: insets.top,
        backgroundColor: colors.header,
        paddingHorizontal: spacing.xs,
      }}
    >
      <View style={[styles.row, { minHeight: touch.min + spacing.sm }]}>
        <HeaderButton
          icon="back"
          label={ko.common.back}
          onPress={() => navigation.goBack()}
        />
        <Text
          accessibilityRole="header"
          numberOfLines={2}
          style={[
            typography.subtitle,
            styles.title,
            { color: colors.onHeader },
          ]}
        >
          {keepAll(title)}
        </Text>
        {all.map(a => (
          <HeaderButton key={a.label} {...a} />
        ))}
      </View>
    </View>
  );
}

/** 머리 영역(파란 바탕)의 아이콘 버튼 */
export function HeaderButton({ icon, label, onPress }: TopBarAction) {
  const { colors, touch, radius } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [
        styles.iconButton,
        {
          width: touch.min,
          height: touch.min,
          borderRadius: radius.pill,
          backgroundColor: pressed ? 'rgba(255,255,255,0.18)' : 'transparent',
        },
      ]}
    >
      <Icon name={icon} color={colors.onHeader} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
