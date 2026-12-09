import { useState, type ReactNode } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';

/** 확대 배율: 100%(폭 맞춤) ~ 220%, 25%씩 */
const MIN_SCALE = 1;
const MAX_SCALE = 2.2;
const STEP = 0.25;

/**
 * 그림 한 장을 축소 / 맞춤 / 확대 버튼으로 봅니다 (유형별 서류, 서류 예시 그림).
 * 확대하면 그림 상자 안에서 가로로, 화면 전체로는 세로로 스크롤됩니다.
 */
export function ZoomImage({
  source,
  label,
  fitWidth,
  caption,
}: {
  source: ImageSourcePropType;
  /** 화면 읽기용 그림 이름 */
  label: string;
  /** 100%일 때 그림 폭 (테두리 안쪽) */
  fitWidth: number;
  /** 버튼 왼쪽에 둘 한 줄 (선택) */
  caption?: ReactNode;
}) {
  const { colors, spacing, radius } = useTheme();
  const [scale, setScale] = useState(MIN_SCALE);
  const resolved = Image.resolveAssetSource(source);
  const ratio =
    resolved?.width && resolved?.height ? resolved.height / resolved.width : 1;
  const imgWidth = Math.round(fitWidth * scale);

  return (
    <View style={{ gap: spacing.md }}>
      <View style={[styles.toolbar, { gap: spacing.sm }]}>
        {caption ? <View style={styles.flex}>{caption}</View> : null}
        <View style={[styles.row, { gap: spacing.xs }]}>
          <ZoomButton
            label={ko.typedocs.zoomOut}
            a11y={ko.typedocs.zoomOutLabel}
            disabled={scale <= MIN_SCALE}
            onPress={() =>
              setScale(s => Math.max(MIN_SCALE, +(s - STEP).toFixed(2)))
            }
          />
          <ZoomButton
            label={ko.typedocs.zoomFit}
            a11y={ko.typedocs.zoomFitLabel}
            disabled={scale === MIN_SCALE}
            onPress={() => setScale(MIN_SCALE)}
          />
          <ZoomButton
            label={ko.typedocs.zoomIn}
            a11y={ko.typedocs.zoomInLabel}
            disabled={scale >= MAX_SCALE}
            onPress={() =>
              setScale(s => Math.min(MAX_SCALE, +(s + STEP).toFixed(2)))
            }
          />
        </View>
      </View>
      <View
        style={[
          styles.frame,
          {
            borderColor: colors.border,
            borderRadius: radius.md,
            backgroundColor: colors.surface,
          },
        ]}
      >
        <ScrollView horizontal scrollEnabled={scale > MIN_SCALE}>
          <Image
            source={source}
            accessibilityLabel={label}
            accessibilityHint={ko.typedocs.zoomLevel(Math.round(scale * 100))}
            style={{ width: imgWidth, height: Math.round(imgWidth * ratio) }}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
        </ScrollView>
      </View>
    </View>
  );
}

/** KRDS 보조 버튼 (흰 바탕 + 테두리) */
function ZoomButton({
  label,
  a11y,
  disabled,
  onPress,
}: {
  label: string;
  a11y: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const { colors, typography, radius, touch, spacing } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: touch.min - 8,
          paddingHorizontal: spacing.md,
          borderRadius: radius.md,
          borderColor: colors.borderStrong,
          backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
          opacity: disabled ? 0.4 : 1,
        },
      ]}
    >
      <Text
        maxFontSizeMultiplier={1.3}
        style={[typography.labelSmall, { color: colors.text }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  frame: { borderWidth: 1, overflow: 'hidden' },
  button: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
