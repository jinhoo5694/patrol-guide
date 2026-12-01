import { keepAll } from './keepAll';
import { useNavigation } from '@react-navigation/native';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useContent } from '../content/ContentProvider';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { HeaderButton } from './TopBar';
import { Icon } from './Icon';

const emblem = require('../../assets/brand/police-emblem.png');

/**
 * 탭 화면 공통 머리 영역 (docs/05-direction-v2.md 3장):
 * 분야 이름, 법령 기준, 설정 아이콘, 항상 보이는 검색창.
 */
export function AppHeader() {
  const { colors, typography, spacing, radius, touch } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { bundle } = useContent();
  const domain = bundle.domains[0];

  return (
    <View
      style={{
        backgroundColor: colors.header,
        paddingTop: insets.top + spacing.sm,
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.md,
        gap: spacing.md,
      }}
    >
      <View style={[styles.row, { gap: spacing.md }]}>
        <Image
          source={emblem}
          style={styles.emblem}
          accessibilityIgnoresInvertColors
        />
        <View style={styles.flex}>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={1.4}
            style={[typography.bodyStrong, { color: colors.onHeader }]}
          >
            {keepAll(domain?.title ?? ko.appName)}
          </Text>
          {domain ? (
            <Text
              maxFontSizeMultiplier={1.4}
              style={[typography.caption, { color: colors.onHeaderSubtle }]}
            >
              {ko.header.lawBase(domain.lawBase)}
            </Text>
          ) : null}
        </View>
        <HeaderButton
          icon="settings"
          label={ko.common.settings}
          onPress={() => navigation.navigate('Settings')}
        />
      </View>
      <Pressable
        onPress={() => navigation.navigate('Search')}
        accessibilityRole="search"
        accessibilityLabel={ko.common.search}
        style={[
          styles.search,
          {
            backgroundColor: colors.surface,
            borderRadius: radius.md,
            minHeight: touch.min,
            paddingHorizontal: spacing.md,
            gap: spacing.sm,
          },
        ]}
      >
        <Icon name="search" size={20} color={colors.textSecondary} />
        <Text
          numberOfLines={1}
          style={[
            typography.body,
            styles.flex,
            { color: colors.textSecondary },
          ]}
        >
          {ko.header.searchPlaceholder}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flex: {
    flex: 1,
  },
  emblem: {
    width: 40,
    height: 40,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
