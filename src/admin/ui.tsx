import { useCallback, useRef, useState, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { keepAll } from '../components/keepAll';
import { Screen } from '../screens/Screen';
import { useTheme } from '../theme';
import { useAdmin } from './AdminProvider';
import { adminError } from './errors';

/** 머리 영역 + 스크롤되는 내용. 키보드가 올라오면 내용이 밀려 올라갑니다. */
export function Page({
  header,
  children,
  onLayout,
}: {
  header?: ReactNode;
  children: ReactNode;
  onLayout?: () => void;
}) {
  const { spacing } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Screen>
      {header ?? <View style={{ height: insets.top }} />}
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <ScrollView
          onLayout={onLayout}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingTop: spacing.lg,
            paddingBottom: insets.bottom + spacing.xl,
            paddingHorizontal: spacing.lg,
            gap: spacing.xl,
          }}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

/** 항목명과 값을 한 줄씩. 선으로만 나눕니다. */
export function InfoRows({
  rows,
  joined = false,
}: {
  rows: readonly [string, string][];
  /** 바로 아래에 누르는 줄(Rows)이 이어져 있으면 마지막 아랫선을 그리지 않음 */
  joined?: boolean;
}) {
  const { colors, typography, spacing } = useTheme();
  return (
    <View style={[styles.top, { borderColor: colors.border }]}>
      {rows.map(([label, value], i) => (
        <View
          key={label}
          accessible
          style={[
            styles.row,
            !(joined && i === rows.length - 1) && styles.bottom,
            {
              borderColor: colors.border,
              paddingVertical: spacing.md,
              gap: spacing.lg,
            },
          ]}
        >
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            {label}
          </Text>
          <Text
            style={[
              typography.label,
              styles.flex,
              styles.right,
              { color: colors.text },
            ]}
          >
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** 화면 좌우 끝까지 선을 긋는 목록 자리. 안에 ListRow를 넣습니다. */
export function Rows({ children }: { children: ReactNode }) {
  const { colors, spacing } = useTheme();
  return (
    <View
      style={[
        styles.top,
        styles.bottom,
        { borderColor: colors.border, marginHorizontal: -spacing.lg },
      ]}
    >
      {children}
    </View>
  );
}

/** 본문 안내 */
export function Body({ children }: { children: string }) {
  const { colors, typography } = useTheme();
  return (
    <Text style={[typography.body, { color: colors.text }]}>
      {keepAll(children)}
    </Text>
  );
}

/** 구역 제목 */
export function Heading({ children }: { children: string }) {
  const { colors, typography } = useTheme();
  return (
    <Text
      accessibilityRole="header"
      style={[typography.title, { color: colors.text }]}
    >
      {keepAll(children)}
    </Text>
  );
}

/** 하나만 고르는 줄 (KRDS 라디오) */
export function Choice({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors, typography, spacing, touch } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={[styles.row, { minHeight: touch.min, gap: spacing.md }]}
    >
      <View
        style={[
          styles.radio,
          { borderColor: selected ? colors.primary : colors.borderStrong },
        ]}
      >
        {selected ? (
          <View style={[styles.dot, { backgroundColor: colors.primary }]} />
        ) : null}
      </View>
      <Text style={[typography.body, styles.flex, { color: colors.text }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export type Notice<At extends string> = {
  at: At;
  text: string;
  error?: boolean;
};

/** 안내나 오류 한 줄 */
export function NoticeText({
  notice,
}: {
  notice: { text: string; error?: boolean } | null;
}) {
  const { colors, typography } = useTheme();
  if (!notice) {
    return null;
  }
  return (
    <Text
      accessibilityLiveRegion="polite"
      style={[
        typography.bodySmall,
        { color: notice.error ? colors.danger : colors.text },
      ]}
    >
      {keepAll(notice.text)}
    </Text>
  );
}

/**
 * 버튼 동작의 공통 처리. 하는 동안 다른 버튼을 막고, 실패하면 누른 버튼 아래에 이유를 보여 줍니다.
 * 동작이 글을 돌려주면 안내로 보여 줍니다.
 */
export function useAction<At extends string>() {
  const { refresh } = useAdmin();
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const [notice, setNotice] = useState<Notice<At> | null>(null);

  const run = useCallback(
    async (
      at: At,
      action: () => Promise<string | void>,
      from?: 'qr' | 'code',
    ) => {
      if (working.current) {
        return;
      }
      Keyboard.dismiss();
      working.current = true;
      setBusy(true);
      setNotice(null);
      try {
        const text = await action();
        if (text) {
          setNotice({ at, text });
        }
      } catch (e) {
        if ((e as { code?: string }).code === 'LOCKED') {
          await refresh().catch(() => {});
          return;
        }
        setNotice({ at, text: adminError(e, from), error: true });
      } finally {
        working.current = false;
        setBusy(false);
      }
    },
    [refresh],
  );

  const noticeAt = (at: At) =>
    notice?.at === at ? <NoticeText notice={notice} /> : null;

  /** 입력값이 잘못됐을 때처럼 동작 없이 바로 알립니다 */
  const warn = (at: At, text: string) => setNotice({ at, text, error: true });
  const clear = useCallback(() => setNotice(null), []);

  return { busy, run, noticeAt, warn, clear };
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  right: { textAlign: 'right' },
  top: { borderTopWidth: StyleSheet.hairlineWidth },
  bottom: { borderBottomWidth: StyleSheet.hairlineWidth },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
