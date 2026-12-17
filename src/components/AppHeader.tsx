import { useNavigation } from '@react-navigation/native';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useActivation } from '../activation/ActivationProvider';
import { useContent } from '../content/ContentProvider';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Icon } from './Icon';

/** 만료 며칠 전부터 남은 날 수를 보여 줄지 (docs/07-activation.md 5장) */
const EXPIRY_NOTICE_DAYS = 14;

const emblem = require('../../assets/brand/police-emblem.png');

/**
 * 탭 화면 머리 영역 (KRDS 헤더: 흰 바탕 + 기관 상징).
 * 분야 이름, 법령 기준, 검색창. 만료가 가까우면 남은 날 수.
 */
export function AppHeader() {
  const { colors, typography, spacing, radius, touch } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { bundle } = useContent();
  const { daysLeft } = useActivation();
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
          {/* 제목은 한 줄: 넘치면 글자를 조금 줄여 맞춥니다 */}
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            maxFontSizeMultiplier={1.4}
            style={[typography.subtitle, { color: colors.onHeader }]}
          >
            {domain?.title ?? ko.appName}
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
        {daysLeft !== null && daysLeft <= EXPIRY_NOTICE_DAYS ? (
          <Text
            maxFontSizeMultiplier={1.4}
            style={[typography.labelSmall, { color: colors.warning }]}
          >
            {ko.header.expiresIn(daysLeft)}
          </Text>
        ) : null}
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
  /** 경찰 독수리 마크 (가로:세로 약 1.6:1) */
  emblem: { width: 45, height: 28 },
});
