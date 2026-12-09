import { keepAll } from '../components/keepAll';
import { useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Card } from '../components/Card';
import { StatusView } from '../components/StatusView';
import { HeaderButton, TopBar } from '../components/TopBar';
import { ZoomImage } from '../components/ZoomImage';
import { appConfig } from '../config/app.config';
import { useContent } from '../content/ContentProvider';
import { findForm } from '../content/selectors';
import type { FormExample } from '../content/types';
import type { RootScreenProps } from '../navigation/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Screen } from './Screen';

/**
 * 서류 보기 (3단계): 작성 예시(가상 사례) 표 + 글자 확대, 예시 서류 그림(누르면 크게 보기),
 * 작성 요건·핵심 기재 포인트. 인쇄·공유는 넣지 않습니다.
 */
export function FormScreen({ route }: RootScreenProps<'Form'>) {
  const { colors, typography, spacing, radius } = useTheme();
  const { bundle } = useContent();
  const form = findForm(bundle, route.params.formId);
  const sizes = appConfig.formFontSizes;
  const [sizeIdx, setSizeIdx] = useState(
    Math.max(0, sizes.indexOf(appConfig.formFontSizeDefault)),
  );
  const [viewing, setViewing] = useState<FormExample | null>(null);
  const { width } = useWindowDimensions();

  if (!form) {
    return (
      <Screen>
        <TopBar title="" />
        <StatusView title={ko.form.notFound} />
      </Screen>
    );
  }

  const fontSize = sizes[sizeIdx];
  return (
    <Screen>
      <TopBar title={form.title} />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
      >
        {form.category || form.subtitle ? (
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {[form.category, form.subtitle].filter(Boolean).join(' · ')}
          </Text>
        ) : null}

        {/* 보기 전환 + 글자 크기 */}
        <View style={[styles.toolbar, { gap: spacing.sm }]}>
          {form.rows.length ? (
            <View style={[styles.row, { gap: spacing.xs }]}>
              <ZoomButton
                label={ko.form.zoomOut}
                a11y={ko.form.zoomOutLabel}
                disabled={sizeIdx === 0}
                onPress={() => setSizeIdx(i => Math.max(0, i - 1))}
              />
              <ZoomButton
                label={ko.form.zoomIn}
                a11y={ko.form.zoomInLabel}
                disabled={sizeIdx === sizes.length - 1}
                onPress={() =>
                  setSizeIdx(i => Math.min(sizes.length - 1, i + 1))
                }
              />
            </View>
          ) : null}
        </View>

        {form.rows.length ? (
          <View
            style={[
              styles.paper,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.md,
              },
            ]}
          >
            <View style={[styles.gap2, { padding: spacing.md }]}>
              <Text
                style={[
                  typography.subtitle,
                  styles.center,
                  { color: colors.text },
                ]}
              >
                {keepAll(form.title)}
              </Text>
              <Text
                style={[
                  typography.caption,
                  styles.center,
                  { color: colors.textSecondary },
                ]}
              >
                {ko.form.badgeExample}
              </Text>
            </View>
            {form.rows.map((r, i) => (
              <View
                key={i}
                style={[styles.formRow, { borderTopColor: colors.border }]}
              >
                <View
                  style={[
                    styles.formKey,
                    {
                      backgroundColor: colors.surfaceAlt,
                      borderRightColor: colors.border,
                      padding: spacing.sm,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.bold,
                      {
                        fontSize,
                        lineHeight: fontSize * 1.45,
                        color: colors.text,
                      },
                    ]}
                  >
                    {keepAll(r.k)}
                  </Text>
                </View>
                <View style={[styles.flex, { padding: spacing.sm }]}>
                  <Text
                    selectable
                    style={{
                      fontSize,
                      lineHeight: fontSize * 1.5,
                      color: colors.primary,
                    }}
                  >
                    {r.ex}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}

        <Examples
          examples={form.examples}
          width={width - spacing.lg * 2}
          onOpen={setViewing}
        />

        {form.requirements.length ? (
          <Card title={ko.form.requirementsTitle}>
            <Bullets items={form.requirements} />
          </Card>
        ) : null}
        {form.tips.length ? (
          <Card title={ko.form.tipsTitle}>
            <Bullets items={form.tips} />
          </Card>
        ) : null}
      </ScrollView>
      <ExampleViewer example={viewing} onClose={() => setViewing(null)} />
    </Screen>
  );
}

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
  const { colors, typography, radius, touch } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.zoom,
        {
          minWidth: touch.min,
          minHeight: touch.min - 4,
          borderRadius: radius.md,
          borderColor: colors.border,
          backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
          opacity: disabled ? 0.4 : 1,
        },
      ]}
    >
      <Text style={[typography.bodyStrong, { color: colors.text }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function Bullets({ items }: { items: string[] }) {
  const { colors, typography, spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      {items.map((t, i) => (
        <View key={i} style={[styles.row, styles.top, { gap: spacing.sm }]}>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            •
          </Text>
          <Text
            selectable
            style={[typography.body, styles.flex, { color: colors.text }]}
          >
            {t}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * 서류 예시 그림 목록. npm run content 가 content/forms/*.yaml 의 examples 를 보고
 * dist/content/formImages.js 를 만들어 줍니다 (그림 파일 + yaml 한 줄이면 됨).
 */
const formImages: Record<
  string,
  number
> = require('../../dist/content/formImages.js');

/** 예시 서류 (형 HTML의 '추후 예시 서류 첨부 공간'). 그림을 누르면 크게 봅니다. */
function Examples({
  examples,
  width,
  onOpen,
}: {
  examples: FormExample[];
  width: number;
  onOpen: (x: FormExample) => void;
}) {
  const { colors, typography, spacing, radius } = useTheme();
  const shown = examples.filter(x => formImages[x.file]);
  return (
    <Card title={ko.form.examplesTitle}>
      {shown.length === 0 ? (
        <View
          style={[
            styles.empty,
            {
              borderColor: colors.border,
              borderRadius: radius.md,
              padding: spacing.lg,
            },
          ]}
        >
          <Text
            style={[
              typography.caption,
              styles.center,
              { color: colors.textSecondary },
            ]}
          >
            {ko.form.examplesEmpty}
          </Text>
        </View>
      ) : (
        <View style={{ gap: spacing.lg }}>
          {shown.map(x => {
            const source = formImages[x.file];
            const resolved = Image.resolveAssetSource(source);
            const ratio =
              resolved?.width && resolved?.height
                ? resolved.height / resolved.width
                : 1.414;
            // 카드 안쪽 폭 (카드 여백 양쪽 + 테두리)
            const w = width - spacing.md * 2 - 2;
            return (
              <Pressable
                key={x.file}
                onPress={() => onOpen(x)}
                accessibilityRole="imagebutton"
                accessibilityLabel={`${ko.form.examplesTitle} ${x.caption}`}
                accessibilityHint={ko.form.examplesOpen}
                style={{ gap: spacing.xs }}
              >
                {x.caption ? (
                  <Text
                    style={[
                      typography.caption,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {x.caption}
                  </Text>
                ) : null}
                <Image
                  source={source}
                  style={[
                    styles.thumb,
                    {
                      width: w,
                      height: w * ratio,
                      borderColor: colors.border,
                      borderRadius: radius.sm,
                    },
                  ]}
                  resizeMode="contain"
                  accessibilityIgnoresInvertColors
                />
              </Pressable>
            );
          })}
        </View>
      )}
    </Card>
  );
}

/** 예시 서류 크게 보기 (축소 / 맞춤 / 확대) */
function ExampleViewer({
  example,
  onClose,
}: {
  example: FormExample | null;
  onClose: () => void;
}) {
  const { colors, typography, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const source = example ? formImages[example.file] : undefined;
  return (
    <Modal
      visible={!!example && !!source}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.row,
            styles.viewerBar,
            {
              paddingTop: insets.top,
              paddingHorizontal: spacing.lg,
              borderBottomColor: colors.border,
              backgroundColor: colors.surface,
              gap: spacing.sm,
            },
          ]}
        >
          <Text
            numberOfLines={2}
            style={[typography.bodyStrong, styles.flex, { color: colors.text }]}
          >
            {ko.form.examplesTitle}
            {example?.caption ? ` · ${example.caption}` : ''}
          </Text>
          <HeaderButton
            icon="close"
            label={ko.common.close}
            onPress={onClose}
          />
        </View>
        {source ? (
          <ScrollView
            contentContainerStyle={{
              padding: spacing.lg,
              paddingBottom: insets.bottom + spacing.lg,
            }}
          >
            <ZoomImage
              key={example?.file}
              source={source}
              label={example?.caption ?? ko.form.examplesTitle}
              fitWidth={width - spacing.lg * 2 - 2}
            />
          </ScrollView>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap2: { gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center' },
  top: { alignItems: 'flex-start' },
  bold: { fontWeight: '700' },
  center: { textAlign: 'center' },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  zoom: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  paper: { borderWidth: 1, overflow: 'hidden' },
  empty: { borderWidth: 1, borderStyle: 'dashed' },
  thumb: { borderWidth: StyleSheet.hairlineWidth },
  viewerBar: { borderBottomWidth: StyleSheet.hairlineWidth, minHeight: 56 },
  formRow: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  formKey: { width: '32%', borderRightWidth: StyleSheet.hairlineWidth },
});
