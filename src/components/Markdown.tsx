import { Fragment, useMemo, type ReactNode } from 'react';
import {
  PixelRatio,
  StyleSheet,
  Text,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import {
  Renderer,
  useMarkdown,
  type RendererInterface,
} from 'react-native-marked';
import { useTheme, type Theme } from '../theme';

/**
 * 섹션 본문(마크다운) 표시.
 * - text: 일반 본문
 * - steps: 번호 목록을 큰 번호로 (초동 조치)
 * - cards: 목록 항목마다 카드로 (법적 근거 카드, 화면 설계 5장)
 */
/** 번호 글자가 커질 수 있는 최대 배율 */
const MAX_STEP_SCALE = 1.6;

export type MarkdownVariant = 'text' | 'steps' | 'cards';

class SectionRenderer extends Renderer implements RendererInterface {
  constructor(private variant: MarkdownVariant, private theme: Theme) {
    super({ selectable: true });
  }

  list(
    ordered: boolean,
    li: ReactNode[],
    listStyle?: ViewStyle,
    textStyle?: TextStyle,
    startIndex?: number,
  ): ReactNode {
    const { colors, spacing, radius, typography } = this.theme;
    const key = this.getKey();

    if (this.variant === 'steps' && ordered) {
      const start = startIndex ?? 1;
      // 시스템 글자 크기를 키우면 번호 원도 같이 키웁니다.
      const circle = 36 * Math.min(PixelRatio.getFontScale(), MAX_STEP_SCALE);
      return (
        <View key={key} style={{ gap: spacing.md }}>
          {li.map((item, i) => (
            <View key={i} style={[styles.step, { gap: spacing.md }]}>
              <View
                style={[
                  styles.stepNumber,
                  {
                    backgroundColor: colors.primary,
                    borderRadius: radius.pill,
                    minWidth: circle,
                    minHeight: circle,
                  },
                ]}
              >
                <Text
                  style={[typography.stepNumber, { color: colors.onPrimary }]}
                  maxFontSizeMultiplier={MAX_STEP_SCALE}
                >
                  {start + i}
                </Text>
              </View>
              <View style={styles.flex}>{item}</View>
            </View>
          ))}
        </View>
      );
    }

    if (this.variant === 'cards') {
      return (
        <View key={key} style={{ gap: spacing.sm }}>
          {li.map((item, i) => (
            <View
              key={i}
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderLeftColor: colors.primary,
                  borderRadius: radius.md,
                  padding: spacing.md,
                },
              ]}
            >
              {item}
            </View>
          ))}
        </View>
      );
    }

    return super.list(ordered, li, listStyle, textStyle, startIndex);
  }
}

export function Markdown({
  value,
  variant = 'text',
}: {
  value: string;
  variant?: MarkdownVariant;
}) {
  const theme = useTheme();
  const { colors, typography, spacing } = theme;

  const renderer = useMemo(
    () => new SectionRenderer(variant, theme),
    [variant, theme],
  );

  const mdStyles = useMemo(
    () => ({
      text: { ...typography.body, color: colors.text },
      li: { ...typography.body, color: colors.text },
      paragraph: { paddingVertical: 0, marginBottom: spacing.xs },
      strong: { fontWeight: '700' as const, color: colors.text },
      em: { fontStyle: 'italic' as const, color: colors.text },
      link: { color: colors.primary, textDecorationLine: 'underline' as const },
      h3: { ...typography.subtitle, color: colors.text, marginTop: spacing.sm },
      h4: { ...typography.bodyStrong, color: colors.text },
      blockquote: {
        borderLeftColor: colors.border,
        backgroundColor: colors.surfaceAlt,
        paddingHorizontal: spacing.md,
      },
      list: { marginBottom: 0 },
      hr: { backgroundColor: colors.border },
    }),
    [colors, typography, spacing],
  );

  const elements = useMarkdown(value, {
    renderer,
    styles: mdStyles,
    colorScheme: theme.dark ? 'dark' : 'light',
  });

  return (
    <View style={{ gap: spacing.sm }}>
      {elements.map((el, i) => (
        <Fragment key={i}>{el}</Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, paddingTop: 4 },
  step: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  stepNumber: {
    minWidth: 36,
    minHeight: 36,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 4,
  },
});
