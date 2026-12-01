import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import { useTheme } from '../theme';

/**
 * 짧은 글에 굵게(**...**)와 줄바꿈, "- " 목록만 처리합니다.
 * 마크다운 파서는 "**...(형사처벌)**으로"처럼 닫는 ** 바로 뒤에 한글이 붙으면
 * 굵게를 인식하지 못해서, 콘텐츠의 짧은 글은 이 부품으로 보여 줍니다.
 */
export function RichText({
  text,
  style,
  boldStyle,
  selectable = true,
}: {
  text: string;
  style?: StyleProp<TextStyle>;
  boldStyle?: StyleProp<TextStyle>;
  selectable?: boolean;
}) {
  const { colors, typography, spacing } = useTheme();
  const base: StyleProp<TextStyle> = [
    typography.body,
    { color: colors.text },
    style,
  ];
  const blocks = text.split(/\n{2,}/);
  return (
    <View style={{ gap: spacing.sm }}>
      {blocks.map((block, i) => {
        const lines = block.split('\n');
        if (lines.every(l => l.startsWith('- '))) {
          return (
            <View key={i} style={{ gap: spacing.xs }}>
              {lines.map((l, j) => (
                <View key={j} style={[styles.row, { gap: spacing.sm }]}>
                  <Text style={base}>•</Text>
                  <Text selectable={selectable} style={[base, styles.flex]}>
                    {inline(l.slice(2), boldStyle)}
                  </Text>
                </View>
              ))}
            </View>
          );
        }
        return (
          <Text key={i} selectable={selectable} style={base}>
            {inline(block, boldStyle)}
          </Text>
        );
      })}
    </View>
  );
}

/** 한 줄 안의 굵게 처리만 (Text 안에 넣어 쓸 때) */
export function inline(text: string, boldStyle?: StyleProp<TextStyle>) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <Text key={i} style={[styles.bold, boldStyle]}>
        {part.slice(2, -2)}
      </Text>
    ) : (
      part
    ),
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
});
