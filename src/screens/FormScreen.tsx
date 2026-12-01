import { keepAll } from '../components/keepAll';
import { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Card } from '../components/Card';
import { StatusView } from '../components/StatusView';
import { TopBar } from '../components/TopBar';
import { appConfig } from '../config/app.config';
import { useContent } from '../content/ContentProvider';
import { findForm } from '../content/selectors';
import type { RootScreenProps } from '../navigation/types';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Screen } from './Screen';

type Mode = 'example' | 'blank' | 'image';

/**
 * 서류 보기 (3단계): 작성 예시(가상 사례) / 빈 서식 / (있으면) 예시 이미지 전환,
 * 글자 확대, 작성 요건·핵심 기재 포인트. 인쇄·공유는 넣지 않습니다.
 */
export function FormScreen({ route }: RootScreenProps<'Form'>) {
  const { colors, typography, spacing, radius, touch } = useTheme();
  const { bundle } = useContent();
  const form = findForm(bundle, route.params.formId);
  const sizes = appConfig.formFontSizes;
  const [sizeIdx, setSizeIdx] = useState(
    Math.max(0, sizes.indexOf(appConfig.formFontSizeDefault)),
  );
  const [mode, setMode] = useState<Mode>(
    form && form.rows.length === 0 ? 'image' : 'example',
  );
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
  const modes: { key: Mode; label: string }[] = [
    ...(form.rows.length
      ? [
          { key: 'example' as Mode, label: ko.form.modeExample },
          { key: 'blank' as Mode, label: ko.form.modeBlank },
        ]
      : []),
    ...(form.image ? [{ key: 'image' as Mode, label: ko.form.modeImage }] : []),
  ];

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
          {modes.length > 1 ? (
            <View
              style={[
                styles.toggle,
                {
                  backgroundColor: colors.surfaceAlt,
                  borderRadius: radius.md,
                  padding: spacing.xs,
                },
              ]}
            >
              {modes.map(m => {
                const active = m.key === mode;
                return (
                  <Pressable
                    key={m.key}
                    onPress={() => setMode(m.key)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    style={[
                      styles.toggleBtn,
                      {
                        minHeight: touch.min - 4,
                        borderRadius: radius.md - 2,
                        paddingHorizontal: spacing.sm,
                        backgroundColor: active
                          ? colors.surface
                          : colors.surfaceAlt,
                      },
                    ]}
                  >
                    <Text
                      maxFontSizeMultiplier={1.3}
                      style={[
                        typography.caption,
                        styles.bold,
                        {
                          color: active ? colors.primary : colors.textSecondary,
                        },
                      ]}
                    >
                      {m.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          {mode !== 'image' ? (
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

        {mode === 'image' && form.image ? (
          <FormImage file={form.image} width={width - spacing.lg * 2} />
        ) : (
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
                {mode === 'example' ? ko.form.badgeExample : ko.form.badgeBlank}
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
                      color:
                        mode === 'example'
                          ? colors.primary
                          : colors.textSecondary,
                    }}
                  >
                    {mode === 'example' ? r.ex : r.bl || ko.form.blankCell}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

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

/** 예시 이미지 (dist/content/assets/forms/). 이미지가 생기면 확대 보기를 붙입니다. */
function FormImage({ file, width }: { file: string; width: number }) {
  const { colors, typography } = useTheme();
  const source = formImages[file];
  if (!source) {
    return (
      <Text style={[typography.body, { color: colors.textSecondary }]}>
        {ko.form.notFound}
      </Text>
    );
  }
  const resolved = Image.resolveAssetSource(source);
  const ratio =
    resolved?.width && resolved?.height
      ? resolved.height / resolved.width
      : 1.414;
  return (
    <Image
      source={source}
      style={{ width, height: width * ratio }}
      resizeMode="contain"
      accessibilityIgnoresInvertColors
    />
  );
}

/**
 * 서류 예시 이미지 목록. Metro는 require 경로를 미리 알아야 해서,
 * 이미지를 추가하면 여기에도 한 줄 추가합니다. (아직 이미지 없음)
 */
const formImages: Record<string, number> = {};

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
  toggle: { flexDirection: 'row', flexShrink: 1 },
  toggleBtn: { alignItems: 'center', justifyContent: 'center' },
  zoom: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  paper: { borderWidth: 1, overflow: 'hidden' },
  formRow: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  formKey: { width: '32%', borderRightWidth: StyleSheet.hairlineWidth },
});
