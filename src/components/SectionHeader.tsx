import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';

/** 홈 영역 제목 + (선택) "전체 보기" */
export function SectionHeader({
  title,
  onSeeAll,
}: {
  title: string;
  onSeeAll?: () => void;
}) {
  const { colors, typography, spacing, touch } = useTheme();
  return (
    <View style={[styles.row, { marginBottom: spacing.sm }]}>
      <Text
        accessibilityRole="header"
        style={[typography.title, styles.title, { color: colors.text }]}
      >
        {title}
      </Text>
      {onSeeAll ? (
        <Pressable
          onPress={onSeeAll}
          accessibilityRole="button"
          accessibilityLabel={`${title} ${ko.common.seeAll}`}
          style={[
            styles.seeAll,
            { minHeight: touch.min, paddingHorizontal: spacing.sm },
          ]}
        >
          <Text style={[typography.body, { color: colors.primary }]}>
            {ko.common.seeAll}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  title: {
    flex: 1,
  },
  seeAll: {
    justifyContent: 'center',
  },
});
