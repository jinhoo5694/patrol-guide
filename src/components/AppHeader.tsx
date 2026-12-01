import { useNavigation } from '@react-navigation/native';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useContent } from '../content/ContentProvider';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Icon } from './Icon';
import { keepAll } from './keepAll';

const emblem = require('../../assets/brand/police-emblem.png');

/**
 * 탭 화면 머리 영역 (KRDS 헤더: 흰 바탕 + 기관 상징).
 * 분야 이름, 법령 기준, 설정, 검색창.
 */
export function AppHeader() {
  const { colors, typography, spacing, radius, touch } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { bundle } = useContent();
  const domain = bundle.domains[0];

  return (
    <View
      style={[
        styles.header,
        {
          backgroundColor: colors.header,
          borderBottomColor: colors.border,
          paddingTop: insets.top + spacing.sm,
          paddingHorizontal: spacing.lg,
          paddingBottom: spacing.md,
          gap: spacing.md,
        },
      ]}
    >
      <View style={[styles.row, { gap: spacing.sm }]}>
        <Image
          source={emblem}
          style={styles.emblem}
          accessibilityIgnoresInvertColors
        />
        <View style={styles.flex}>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={1.4}
            style={[typography.subtitle, { color: colors.onHeader }]}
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
        <Pressable
          onPress={() => navigation.navigate('Settings')}
          accessibilityRole="button"
          accessibilityLabel={ko.common.settings}
          hitSlop={4}
          style={[styles.center, { width: touch.min, height: touch.min }]}
        >
          <Icon name="settings" color={colors.onHeader} />
        </Pressable>
      </View>
      {/* KRDS 텍스트 입력 모양 (누르면 검색 화면) */}
      <Pressable
        onPress={() => navigation.navigate('Search')}
        accessibilityRole="search"
        accessibilityLabel={ko.common.search}
        style={[
          styles.row,
          styles.input,
          {
            minHeight: touch.min,
            borderColor: colors.borderStrong,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
            gap: spacing.sm,
            backgroundColor: colors.surface,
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
  header: { borderBottomWidth: StyleSheet.hairlineWidth },
  input: { borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  emblem: { width: 32, height: 32 },
});
