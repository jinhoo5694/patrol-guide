import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSplash } from '../app/splash';
import { useContent } from '../content/ContentProvider';
import { isIntroSeen, markIntroSeen } from '../storage/storage';
import { useTheme } from '../theme';
import { balanceTwoLines } from './keepAll';

const emblem = require('../../assets/brand/police-emblem.png');

type IntroState = {
  visible: boolean;
  openIntro: () => void;
  closeIntro: () => void;
};

const IntroContext = createContext<IntroState | null>(null);

/**
 * 제작 안내 팝업을 열고 닫는 상태.
 * 스플래시가 사라진 뒤, 아직 본 적이 없을 때만 자동으로 한 번 엽니다.
 */
export function IntroProvider({ children }: { children: ReactNode }) {
  const { hidden: splashHidden } = useSplash();
  const { bundle } = useContent();
  const hasIntro = !!bundle.domains[0]?.intro;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (splashHidden && hasIntro && !isIntroSeen()) {
      setVisible(true);
    }
  }, [splashHidden, hasIntro]);

  const openIntro = useCallback(() => setVisible(true), []);
  const closeIntro = useCallback(() => {
    markIntroSeen();
    setVisible(false);
  }, []);

  const value = useMemo(
    () => ({ visible, openIntro, closeIntro }),
    [visible, openIntro, closeIntro],
  );
  return (
    <IntroContext.Provider value={value}>{children}</IntroContext.Provider>
  );
}

export function useIntro(): IntroState {
  const ctx = useContext(IntroContext);
  if (!ctx) {
    throw new Error('useIntro must be used inside IntroProvider');
  }
  return ctx;
}

/**
 * 제작 안내 팝업 (content/domains/<분야>/intro.md).
 * 앱을 처음 켤 때 한 번 보여 줍니다. 설정의 '제작 안내'에서 다시 볼 수 있습니다.
 * intro.md가 없으면 띄우지 않습니다.
 */
export function IntroModal() {
  const { colors, typography, spacing, radius, touch } = useTheme();
  const insets = useSafeAreaInsets();
  const { bundle } = useContent();
  const { visible, closeIntro: close } = useIntro();
  const domain = bundle.domains[0];
  const intro = domain?.intro ?? null;

  // 제작 안내 박스: 세 줄을 같은 글자 크기로, 가장 긴 줄이 한 줄에 들어가게 맞춥니다.
  const lines = useMemo(
    () =>
      intro
        ? [
            {
              text: intro.maker,
              base: typography.labelSmall,
              color: colors.text,
            },
            ...intro.credits.map(c => ({
              text: `${c.role}: ${c.names}`,
              base: typography.bodySmall,
              color: colors.textSecondary,
            })),
          ]
        : [],
    [intro, typography, colors],
  );
  // 글자 폭은 크기에 정확히 비례하지 않아서, 줄인 크기로 다시 재어 맞을 때까지 고칩니다.
  const [scale, setScale] = useState(1);
  const [widths, setWidths] = useState<
    Record<number, { w: number; at: number }>
  >({});
  const [boxWidth, setBoxWidth] = useState(0);
  const onMeasure = useCallback(
    (i: number, at: number, textLines: { width: number }[]) => {
      const w = textLines[0]?.width ?? 0;
      setWidths(prev =>
        prev[i]?.w === w && prev[i]?.at === at
          ? prev
          : { ...prev, [i]: { w, at } },
      );
    },
    [],
  );
  const available = boxWidth - spacing.md * 2;
  useEffect(() => {
    const measured = lines.map((_, i) => widths[i]);
    if (
      available <= 0 ||
      measured.some(m => !m || m.at !== scale || m.w <= 0)
    ) {
      return;
    }
    const maxWidth = Math.max(...measured.map(m => m!.w));
    // 줄이기만 합니다. 실제 글자 크기는 화면 픽셀 단위로 맞춰져서, 다시 키우면 왔다 갔다 합니다.
    if (maxWidth > available) {
      setScale(s => s * (available / maxWidth) * 0.99);
    }
  }, [widths, available, scale, lines]);
  const scaled = (base: number) => {
    const fontSize = base * scale;
    return { fontSize, lineHeight: Math.round(fontSize * 1.5) };
  };

  if (!domain || !intro) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}
    >
      <View
        style={[
          styles.backdrop,
          {
            paddingTop: insets.top + spacing.xl,
            paddingBottom: insets.bottom + spacing.xl,
            paddingHorizontal: spacing.lg,
          },
        ]}
      >
        <View
          accessibilityViewIsModal
          style={[
            styles.panel,
            { backgroundColor: colors.surface, borderRadius: radius.xl },
          ]}
        >
          <ScrollView
            contentContainerStyle={{
              padding: spacing.xl,
              gap: spacing.lg,
            }}
          >
            <View style={[styles.center, { gap: spacing.md }]}>
              <Image
                source={emblem}
                style={styles.emblem}
                accessibilityIgnoresInvertColors
              />
              {/* 제목은 두 줄로 고르게 나눕니다 */}
              <Text
                accessibilityRole="header"
                style={[
                  typography.title,
                  styles.centerText,
                  { color: colors.text },
                ]}
              >
                {balanceTwoLines(domain.title)}
              </Text>
            </View>

            <View
              onLayout={e => setBoxWidth(e.nativeEvent.layout.width)}
              style={[
                {
                  backgroundColor: colors.surfaceAlt,
                  borderRadius: radius.md,
                  padding: spacing.md,
                  gap: spacing.xs,
                },
              ]}
            >
              {/* 글자 폭 재기용 (화면 밖, 보이지 않음) */}
              <View
                pointerEvents="none"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={styles.measure}
              >
                {lines.map((l, i) => (
                  <Text
                    // 크기가 바뀌면 새로 재도록 다시 만듭니다
                    key={`${i}-${scale}`}
                    numberOfLines={1}
                    style={[l.base, scaled(l.base.fontSize)]}
                    onTextLayout={e => onMeasure(i, scale, e.nativeEvent.lines)}
                  >
                    {l.text}
                  </Text>
                ))}
              </View>
              {/* 세 줄 모두 한 줄로, 가장 긴 줄에 맞춘 같은 크기로 */}
              {lines.map((l, i) => (
                <Text
                  key={i}
                  numberOfLines={1}
                  style={[l.base, { color: l.color }, scaled(l.base.fontSize)]}
                >
                  {l.text}
                </Text>
              ))}
            </View>

            <Text style={[typography.bodySmall, { color: colors.text }]}>
              {intro.body}
            </Text>

            <Pressable
              onPress={close}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.center,
                {
                  minHeight: touch.min,
                  borderRadius: radius.md,
                  backgroundColor: colors.primary,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text style={[typography.label, { color: colors.onPrimary }]}>
                {intro.button}
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  panel: { maxHeight: '100%', overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  /** 글자 폭 재기용: 화면 밖의 넓은 칸 */
  measure: {
    position: 'absolute',
    left: -9999,
    top: 0,
    width: 2000,
    opacity: 0,
  },
  /** 경찰 독수리 마크 (가로:세로 약 1.6:1) */
  emblem: { width: 72, height: 45 },
});
