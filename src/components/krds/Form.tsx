import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ko } from '../../strings/ko';
import { useTheme } from '../../theme';
import { keepAll } from '../keepAll';

/** KRDS 입력과 버튼. 일반용 앱의 잠금 화면과 관리자 앱이 함께 씁니다. */

/** 소속, 계급·성명 각각의 최대 글자 수 (ActivationCore.MAX_FIELD_BYTES = 한글 20자) */
const MAX_FIELD_LENGTH = 20;

/** KRDS 단계 표시: 지금 단계만 주색 선과 굵은 글자 */
export function Steps({
  labels,
  current,
}: {
  labels: readonly string[];
  /** 1부터 셉니다 */
  current: number;
}) {
  const { colors, typography, spacing } = useTheme();
  const t = ko.activation;
  return (
    <View style={[styles.row, { gap: spacing.sm }]}>
      {labels.map((label, i) => {
        const active = current === i + 1;
        const color = active ? colors.primary : colors.textSecondary;
        return (
          <View
            key={label}
            accessible
            accessibilityLabel={[
              t.step(i + 1),
              label,
              ...(active ? [t.stepCurrent] : []),
            ].join(' ')}
            style={[
              styles.step,
              {
                borderColor: active ? colors.primary : colors.border,
                paddingTop: spacing.sm,
              },
            ]}
          >
            <Text style={[typography.caption, { color }]}>{t.step(i + 1)}</Text>
            <Text
              style={[
                active ? typography.bodyStrong : typography.body,
                { color },
              ]}
            >
              {keepAll(label)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** KRDS 텍스트 입력: 항목명 + 테두리 칸 */
export function Field({
  label,
  placeholder,
  value,
  onChangeText,
  multiline = false,
  password = false,
  onSubmit,
}: {
  label: string;
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  /** 긴 코드를 붙여넣는 칸. 글자 수를 제한하지 않습니다. */
  multiline?: boolean;
  /** 입력한 글자를 가립니다. 글자 수를 제한하지 않습니다. */
  password?: boolean;
  /** 키보드의 완료를 눌렀을 때 */
  onSubmit?: () => void;
}) {
  const { colors, typography, spacing, radius, touch } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={[typography.labelSmall, { color: colors.text }]}>
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onSubmitEditing={onSubmit}
        placeholder={placeholder}
        placeholderTextColor={colors.tabInactive}
        maxLength={multiline || password ? undefined : MAX_FIELD_LENGTH}
        multiline={multiline}
        secureTextEntry={password}
        autoCorrect={false}
        autoCapitalize="none"
        accessibilityLabel={label}
        style={[
          styles.input,
          {
            fontFamily: typography.body.fontFamily,
            fontSize: typography.body.fontSize,
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: focused ? colors.primary : colors.borderStrong,
            borderRadius: radius.md,
            minHeight: multiline ? touch.min * 2 : touch.min,
            paddingHorizontal: spacing.md,
          },
          multiline && styles.multiline,
        ]}
      />
    </View>
  );
}

/** KRDS 버튼: 주 버튼은 채움, 나머지는 테두리 */
export function Button({
  label,
  onPress,
  primary = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  const { colors, typography, spacing, radius, touch } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.center,
        styles.button,
        {
          minHeight: touch.min,
          borderRadius: radius.md,
          paddingHorizontal: spacing.md,
          borderColor: primary ? colors.primary : colors.borderStrong,
          backgroundColor: primary ? colors.primary : colors.surface,
          opacity: pressed || disabled ? 0.85 : 1,
        },
      ]}
    >
      <Text
        style={[
          typography.label,
          { color: primary ? colors.onPrimary : colors.text },
        ]}
      >
        {keepAll(label)}
      </Text>
    </Pressable>
  );
}

/** 작은 글씨 버튼. expanded를 주면 펼치기·접기 버튼으로 읽힙니다. */
export function TextButton({
  label,
  onPress,
  expanded,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  expanded?: boolean;
  disabled?: boolean;
}) {
  const { colors, typography, touch } = useTheme();
  const hint = expanded ? ko.a11y.collapse : ko.a11y.expand;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ expanded, disabled }}
      accessibilityHint={expanded === undefined ? undefined : hint}
      style={({ pressed }) => [
        styles.center,
        { minHeight: touch.min, opacity: pressed || disabled ? 0.6 : 1 },
      ]}
    >
      <Text
        style={[
          typography.bodySmall,
          styles.underline,
          { color: colors.primary },
        ]}
      >
        {keepAll(label)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  step: { flex: 1, borderTopWidth: 4 },
  input: { borderWidth: 1, paddingVertical: 8 },
  multiline: { textAlignVertical: 'top' },
  button: { borderWidth: 1 },
  underline: { textDecorationLine: 'underline' },
});
