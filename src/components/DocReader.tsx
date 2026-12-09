import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Icon } from './Icon';
import { keepAll } from './keepAll';
import { Markdown } from './Markdown';

/** 목차가 이 수보다 적으면 목차·목차 버튼을 보이지 않습니다. */
const MIN_TOC_ITEMS = 2;

interface Part {
  /** "## " 제목 (맨 앞 머리글 부분은 null) */
  title: string | null;
  body: string;
}

interface TocItem {
  title: string;
  /** parts 안의 위치 */
  index: number;
}

/**
 * 본문을 "## " 제목마다 나눕니다. 조각마다 따로 그려서 그 위치(onLayout)로
 * 목차 이동과 "지금 읽는 곳"을 셉니다. 어떤 개정 .md 든 같은 방식으로 됩니다.
 */
function splitSections(md: string): Part[] {
  const parts: Part[] = [{ title: null, body: '' }];
  for (const line of md.split('\n')) {
    const m = /^##\s+(.+?)\s*$/.exec(line);
    if (m) {
      parts.push({ title: m[1].replace(/\*\*/g, ''), body: '' });
    }
    parts[parts.length - 1].body += `${line}\n`;
  }
  return parts.filter(p => p.body.trim());
}

/**
 * 긴 마크다운 문서 읽기 화면의 본문 (최근 개정, 임시숙소 신청 방법).
 * 읽기 도구: 머리 영역 아래 읽은 만큼 차는 막대, 문서 제목 아래 목차,
 * 목차가 화면 밖으로 나가면 오른쪽 아래 '목차' 버튼 (누르면 아래에서 목차가 올라옴).
 * 목차는 "## " 제목이 2개 이상일 때만 보입니다.
 */
export function DocReader({
  header,
  body,
  inTab = false,
}: {
  /** 머리 영역 (TopBar 또는 AppHeader) */
  header: ReactNode;
  body: string;
  /** 하단 탭이 있는 화면이면 true (목차 버튼을 탭 막대 위에 둠) */
  inTab?: boolean;
}) {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const parts = useMemo(() => splitSections(body), [body]);
  const toc: TocItem[] = parts.flatMap((p, index) =>
    p.title === null ? [] : [{ title: p.title, index }],
  );
  const showToc = toc.length >= MIN_TOC_ITEMS;
  /** 목차를 맨 앞 머리글(문서 제목) 아래에 둘지, 맨 위에 둘지 */
  const tocAfterFirst = parts[0]?.title === null;

  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  /** 본문 영역 안에서 조각마다의 위치 */
  const partY = useRef<number[]>([]);
  const bodyY = useRef(0);
  /** 목차 상자 아래 끝 (조각 또는 본문 영역 기준) */
  const tocBottom = useRef(0);
  const [viewport, setViewport] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const [active, setActive] = useState(-1);
  const [percent, setPercent] = useState(0);
  const [tocHidden, setTocHidden] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const maxScroll = Math.max(1, contentHeight - viewport);
  const progress = scrollY.interpolate({
    inputRange: [0, maxScroll],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  /** 콘텐츠 맨 위 기준 위치 */
  const partTop = (index: number) =>
    bodyY.current + (partY.current[index] ?? 0);
  const tocEnd = () =>
    (tocAfterFirst ? partTop(0) : bodyY.current) + tocBottom.current;

  const onScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    {
      useNativeDriver: true,
      listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        const y = e.nativeEvent.contentOffset.y;
        // 지금 읽는 곳: 화면 위쪽 끝(+ 조금)을 지난 마지막 제목
        let current = -1;
        for (const t of toc) {
          if (
            partY.current[t.index] !== undefined &&
            partTop(t.index) <= y + spacing.xl
          ) {
            current = t.index;
          }
        }
        if (current !== active) {
          setActive(current);
        }
        // 읽기 진행 (화면 읽기 프로그램용, 5% 단위로만 갱신)
        const pct =
          Math.round(Math.min(1, Math.max(0, y / maxScroll)) * 20) * 5;
        if (pct !== percent) {
          setPercent(pct);
        }
        const hidden = y > tocEnd();
        if (hidden !== tocHidden) {
          setTocHidden(hidden);
        }
      },
    },
  );

  const jumpTo = (index: number) => {
    setSheetOpen(false);
    scrollRef.current?.scrollTo({
      y: Math.max(0, partTop(index) - spacing.sm),
      animated: true,
    });
  };

  const tocBox = (
    <TocBox
      items={toc}
      onPress={jumpTo}
      onLayout={bottom => {
        tocBottom.current = bottom;
      }}
    />
  );

  return (
    <>
      {header}
      {/* 읽기 진행 막대 */}
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={ko.amendment.progress}
        accessibilityValue={{ min: 0, max: 100, now: percent }}
        style={[styles.track, { backgroundColor: colors.border }]}
      >
        <Animated.View
          style={[
            styles.fill,
            {
              backgroundColor: colors.primary,
              transform: [{ scaleX: progress }],
            },
          ]}
        />
      </View>
      <Animated.ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        onLayout={e => setViewport(e.nativeEvent.layout.height)}
        onContentSizeChange={(_, h) => setContentHeight(h)}
        contentContainerStyle={{
          padding: spacing.lg,
          paddingBottom: (inTab ? 0 : insets.bottom) + spacing.xxl * 3,
        }}
      >
        <View
          onLayout={e => {
            bodyY.current = e.nativeEvent.layout.y;
          }}
        >
          {showToc && !tocAfterFirst ? tocBox : null}
          {parts.map((p, i) => (
            <View
              key={i}
              onLayout={e => {
                partY.current[i] = e.nativeEvent.layout.y;
              }}
            >
              <Markdown value={p.body} />
              {/* 목차는 문서 제목(맨 앞 머리글) 바로 아래에 둡니다 */}
              {showToc && tocAfterFirst && i === 0 ? tocBox : null}
            </View>
          ))}
        </View>
      </Animated.ScrollView>

      {showToc && tocHidden ? (
        <TocButton
          bottom={(inTab ? 0 : insets.bottom) + spacing.lg}
          onPress={() => setSheetOpen(true)}
        />
      ) : null}
      <TocSheet
        visible={sheetOpen}
        items={toc}
        active={active}
        onClose={() => setSheetOpen(false)}
        onPress={jumpTo}
      />
    </>
  );
}

/** 문서 제목 아래 목차: 작은 이름표 + 구분선 목록 (누르면 그 제목으로 이동) */
function TocBox({
  items,
  onPress,
  onLayout,
}: {
  items: TocItem[];
  onPress: (index: number) => void;
  /** 목차 아래 끝 위치 (부모 기준) */
  onLayout: (bottom: number) => void;
}) {
  const { colors, typography, spacing, touch } = useTheme();
  return (
    <View
      onLayout={e =>
        onLayout(e.nativeEvent.layout.y + e.nativeEvent.layout.height)
      }
      style={{ marginVertical: spacing.lg }}
    >
      <Text
        accessibilityRole="header"
        style={[
          typography.labelSmall,
          { color: colors.textSecondary, paddingBottom: spacing.xs },
        ]}
      >
        {ko.amendment.toc}
      </Text>
      <View style={[styles.lines, { borderColor: colors.border }]}>
        {items.map((t, n) => (
          <Pressable
            key={t.index}
            onPress={() => onPress(t.index)}
            accessibilityRole="link"
            style={({ pressed }) => [
              styles.tocRow,
              {
                minHeight: touch.min,
                paddingVertical: spacing.xs,
                paddingHorizontal: spacing.xs,
                borderTopWidth: n === 0 ? 0 : StyleSheet.hairlineWidth,
                borderTopColor: colors.border,
                backgroundColor: pressed ? colors.surfaceAlt : 'transparent',
              },
            ]}
          >
            <Text style={[typography.body, { color: colors.primary }]}>
              {keepAll(t.title)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** 오른쪽 아래 '목차' 버튼 (맨 위 목차가 화면 밖으로 나갔을 때만) */
function TocButton({
  bottom,
  onPress,
}: {
  bottom: number;
  onPress: () => void;
}) {
  const { colors, typography, spacing, radius, touch } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={ko.amendment.tocOpen}
      style={({ pressed }) => [
        styles.fab,
        {
          bottom,
          right: spacing.lg,
          minHeight: touch.min,
          paddingHorizontal: spacing.lg,
          gap: spacing.sm,
          borderRadius: radius.pill,
          borderColor: colors.borderStrong,
          backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
        },
      ]}
    >
      <Icon name="list" size={20} color={colors.text} />
      <Text style={[typography.label, { color: colors.text }]}>
        {ko.amendment.toc}
      </Text>
    </Pressable>
  );
}

/** 아래에서 올라오는 목차. 지금 읽는 곳은 굵게 + 주색 + 왼쪽 막대 */
function TocSheet({
  visible,
  items,
  active,
  onClose,
  onPress,
}: {
  visible: boolean;
  items: TocItem[];
  active: number;
  onClose: () => void;
  onPress: (index: number) => void;
}) {
  const { colors, typography, spacing, radius, touch, fonts } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={styles.flex}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={ko.common.close}
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.xl,
              borderTopRightRadius: radius.xl,
              paddingBottom: insets.bottom + spacing.sm,
            },
          ]}
        >
          <View
            style={[
              styles.sheetHead,
              {
                paddingLeft: spacing.lg,
                paddingRight: spacing.xs,
                minHeight: touch.min + spacing.sm,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <Text
              accessibilityRole="header"
              style={[typography.title, styles.flex, { color: colors.text }]}
            >
              {ko.amendment.toc}
            </Text>
            <SheetClose onPress={onClose} />
          </View>
          <ScrollView contentContainerStyle={{ paddingVertical: spacing.xs }}>
            {items.map(t => {
              const current = t.index === active;
              return (
                <Pressable
                  key={t.index}
                  onPress={() => onPress(t.index)}
                  accessibilityRole="link"
                  accessibilityState={{ selected: current }}
                  style={({ pressed }) => [
                    styles.sheetRow,
                    {
                      minHeight: touch.min,
                      paddingVertical: spacing.xs,
                      paddingHorizontal: spacing.lg,
                      backgroundColor: pressed
                        ? colors.surfaceAlt
                        : current
                        ? colors.primarySoft
                        : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.body,
                      {
                        color: current ? colors.primary : colors.text,
                        fontFamily: current ? fonts.bold : fonts.regular,
                      },
                    ]}
                  >
                    {keepAll(t.title)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** 목차 창 닫기 (머리 영역 버튼과 같은 모양, 흰 바탕용 색) */
function SheetClose({ onPress }: { onPress: () => void }) {
  const { colors, touch, radius } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={ko.common.close}
      hitSlop={4}
      style={({ pressed }) => [
        styles.center,
        {
          width: touch.min,
          height: touch.min,
          borderRadius: radius.pill,
          backgroundColor: pressed ? colors.surfaceAlt : 'transparent',
        },
      ]}
    >
      <Icon name="close" color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  track: { height: 3, overflow: 'hidden' },
  fill: { height: 3, width: '100%', transformOrigin: 'left' },
  lines: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tocRow: { justifyContent: 'center' },
  fab: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    elevation: 2,
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  sheet: { maxHeight: '70%' },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetRow: { justifyContent: 'center' },
});
