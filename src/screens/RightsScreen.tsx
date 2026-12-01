import { keepAll } from '../components/keepAll';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppHeader } from '../components/AppHeader';
import { RichText } from '../components/RichText';
import { StatusView } from '../components/StatusView';
import { useContent } from '../content/ContentProvider';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Screen } from './Screen';

/** 피해자 권리고지 큰글씨 (글자 크기 4단계) */
export function RightsScreen() {
  const { colors, spacing, radius, touch } = useTheme();
  const { bundle } = useContent();
  const rights = bundle.domains[0]?.rights;
  const [size, setSize] = useState(rights?.defaultSize ?? 18);

  if (!rights) {
    return (
      <Screen>
        <AppHeader />
        <StatusView title={ko.status.empty} />
      </Screen>
    );
  }

  const lineHeight = Math.round(size * 1.6);
  return (
    <Screen>
      <AppHeader />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        <View
          accessibilityRole="radiogroup"
          style={[styles.sizes, { gap: spacing.xs }]}
        >
          {rights.sizes.map(s => {
            const active = s.size === size;
            return (
              <Pressable
                key={s.size}
                onPress={() => setSize(s.size)}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                style={[
                  styles.sizeBtn,
                  {
                    minHeight: touch.min,
                    borderRadius: radius.md,
                    borderColor: active ? colors.primary : colors.border,
                    backgroundColor: active ? colors.primary : colors.surface,
                  },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={[
                    styles.bold,
                    { color: active ? colors.onPrimary : colors.text },
                  ]}
                >
                  {s.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View
          style={[
            styles.board,
            {
              backgroundColor: colors.surface,
              borderColor: colors.primary,
              borderRadius: radius.lg,
              padding: spacing.lg,
              gap: spacing.md,
            },
          ]}
        >
          <Text
            accessibilityRole="header"
            style={[
              styles.bold,
              {
                fontSize: size + 4,
                lineHeight: lineHeight + 6,
                color: colors.text,
              },
            ]}
          >
            {keepAll(rights.title)}
          </Text>
          <RichText text={rights.body} style={{ fontSize: size, lineHeight }} />
          {rights.hotlines.length ? (
            <View
              style={{
                backgroundColor: colors.primarySoft,
                borderRadius: radius.md,
                padding: spacing.md,
                gap: spacing.xs,
              }}
            >
              {rights.hotlines.map((h, i) => (
                <Text
                  key={i}
                  selectable
                  style={[
                    styles.bold,
                    styles.center,
                    { fontSize: size, lineHeight, color: colors.primary },
                  ]}
                >
                  {h}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bold: { fontWeight: '700' },
  center: { textAlign: 'center' },
  sizes: { flexDirection: 'row' },
  sizeBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  board: { borderWidth: 2 },
});
