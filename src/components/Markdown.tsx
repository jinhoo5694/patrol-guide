import {
  Children,
  cloneElement,
  Fragment,
  isValidElement,
  useMemo,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  Dimensions,
  PixelRatio,
  ScrollView,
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
 * 표(| 표 |)는 KRDS 표 모양으로 그리고, 화면보다 넓으면 옆으로 밀어 봅니다.
 * 인용(> 상자)은 왼쪽 회색 선 + 옅은 회색 바탕입니다.
 */
/** 번호 글자가 커질 수 있는 최대 배율 */
const MAX_STEP_SCALE = 1.6;

/** 표 칸의 최소 너비 */
const MIN_COL_WIDTH = 120;
/** 화면에 맞춰 넣을 때 허용하는 가장 좁은 칸 */
const FIT_MIN_COL_WIDTH = 100;
/** 표가 옆으로 넘칠 때 한 칸의 최대 너비 */
const MAX_COL_WIDTH = 200;

/** 마크다운이 만든 글자 조각에서 글자만 모읍니다 (표 칸 너비 어림용). */
function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(textOf).join('');
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return textOf(node.props.children);
  }
  return '';
}

/**
 * 표 칸 글자 크기를 바꿉니다. 마크다운 글자 조각마다 본문 크기가 붙어 있어서,
 * 바깥에서 감싸는 것만으로는 바뀌지 않습니다.
 */
function restyle(node: ReactNode, extra: TextStyle): ReactNode {
  return Children.map(node, child => {
    if (!isValidElement<{ style?: TextStyle; children?: ReactNode }>(child)) {
      return child;
    }
    const el = child as ReactElement<{
      style?: TextStyle;
      children?: ReactNode;
    }>;
    return cloneElement(
      el,
      { style: StyleSheet.flatten([el.props.style, extra]) ?? undefined },
      restyle(el.props.children, extra),
    );
  });
}

/**
 * 칸 너비: 칸마다 최소 120(화면에 맞출 땐 100). 다 들어가면 글자 많은 칸에 남는 너비를 더 주고,
 * 안 들어가면 글자 수만큼(최대 200) 주고 옆으로 밀어 보게 합니다.
 */
function columnWidths(cells: string[][], available: number, charWidth: number) {
  const n = cells[0]?.length ?? 0;
  const want = Array.from(
    { length: n },
    (_, c) =>
      Math.max(0, ...cells.map(row => Array.from(row[c] ?? '').length)) *
      charWidth,
  );
  // 좁은 화면(360dp)에서 3칸 표가 넘치지 않도록, 화면에 맞출 때는 100까지 줄여 줍니다.
  const fitMin = Math.min(MIN_COL_WIDTH, Math.floor(available / n));
  if (fitMin >= FIT_MIN_COL_WIDTH) {
    const extra = want.map(w => Math.max(0, w - fitMin));
    const total = extra.reduce((a, b) => a + b, 0);
    const spare = available - n * fitMin;
    return extra.map(e =>
      Math.floor(fitMin + (total ? (spare * e) / total : spare / n)),
    );
  }
  return want.map(w =>
    Math.round(Math.min(MAX_COL_WIDTH, Math.max(MIN_COL_WIDTH, w))),
  );
}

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

  blockquote(children: ReactNode[]): ReactNode {
    const { colors, spacing, radius } = this.theme;
    return (
      <View
        key={this.getKey()}
        style={[
          {
            borderRadius: radius.md,
            backgroundColor: colors.surfaceAlt,
            padding: spacing.md,
            gap: spacing.xs,
          },
        ]}
      >
        {children}
      </View>
    );
  }

  table(header: ReactNode[][], rows: ReactNode[][][]): ReactNode {
    const { colors, spacing, typography, fonts } = this.theme;
    const fontScale = PixelRatio.getFontScale();
    // 표 왼쪽 테두리(1)만큼 빼야 오른쪽 테두리가 잘리지 않습니다.
    const available = Dimensions.get('window').width - spacing.lg * 2 - 1;
    const widths = columnWidths(
      [header, ...rows].map(r => r.map(textOf)),
      available,
      typography.bodySmall.fontSize * fontScale,
    );
    const total = widths.reduce((a, b) => a + b, 0);
    const cellText: TextStyle = {
      fontSize: typography.bodySmall.fontSize,
      lineHeight: typography.bodySmall.lineHeight,
    };
    const renderRow = (cells: ReactNode[], head: boolean, r: number) => (
      <View
        key={r}
        style={[
          styles.tableRow,
          {
            borderColor: colors.border,
            backgroundColor: head ? colors.surfaceAlt : colors.surface,
          },
        ]}
      >
        {cells.map((cell, c) => (
          <View
            key={c}
            style={[
              styles.tableCell,
              {
                width: widths[c],
                padding: spacing.sm,
                borderColor: colors.border,
              },
            ]}
          >
            <Text
              selectable
              style={[typography.bodySmall, { color: colors.text }]}
            >
              {restyle(
                cell,
                head ? { ...cellText, fontFamily: fonts.bold } : cellText,
              )}
            </Text>
          </View>
        ))}
      </View>
    );
    return (
      <ScrollView
        key={this.getKey()}
        horizontal
        showsHorizontalScrollIndicator={total > available}
        scrollEnabled={total > available}
      >
        <View style={[styles.table, { borderColor: colors.border }]}>
          {renderRow(header, true, -1)}
          {rows.map((row, r) => renderRow(row, false, r))}
        </View>
      </ScrollView>
    );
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
      h1: { ...typography.headline, color: colors.text },
      h2: {
        ...typography.title,
        color: colors.text,
        marginTop: spacing.lg,
        paddingBottom: spacing.xs,
        borderBottomColor: colors.border,
        borderBottomWidth: 1,
      },
      h3: { ...typography.subtitle, color: colors.text, marginTop: spacing.sm },
      h4: { ...typography.bodyStrong, color: colors.text },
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
  },
  table: { borderTopWidth: 1, borderLeftWidth: 1 },
  tableRow: { flexDirection: 'row' },
  tableCell: { borderRightWidth: 1, borderBottomWidth: 1 },
});
