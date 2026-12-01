import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppHeader } from '../components/AppHeader';
import { Card, NoticeBox } from '../components/Card';
import { Icon } from '../components/Icon';
import { appConfig } from '../config/app.config';
import { useContent } from '../content/ContentProvider';
import type { DeadlineKey } from '../content/types';
import { ko } from '../strings/ko';
import {
  addHours,
  computeDeadlines,
  formatKstDateTime,
  formatKstShortDate,
} from '../tools/deadline';
import { useTheme } from '../theme';
import { Screen } from './Screen';

/** 분 단위까지 맞춘 지금 시각 */
function nowToMinute(): Date {
  const d = new Date();
  d.setSeconds(0, 0);
  return d;
}

/**
 * 기한 계산기: 48시간(사후 승인 청구), 72시간(아동 응급분리), 공휴일 반영 연장 마감.
 * 계산 규칙은 src/tools/deadline.ts 에만 있습니다.
 */
export function CalculatorScreen() {
  const { colors, typography, spacing } = useTheme();
  const { bundle } = useContent();
  const texts = bundle.domains[0]?.deadlines;
  const [start, setStart] = useState<Date>(nowToMinute);
  const result = useMemo(
    () => computeDeadlines(start, bundle.holidays, appConfig.deadlines),
    [start, bundle.holidays],
  );
  const card = (key: DeadlineKey) => texts?.cards.find(c => c.key === key);
  const shift = (hours: number) => setStart(s => addHours(s, hours));

  const years = bundle.holidays.map(h => h.year).join('·');
  const updated =
    bundle.holidays
      .map(h => h.updated)
      .sort()
      .at(-1) ?? '';

  return (
    <Screen>
      <AppHeader />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        <Card title={texts?.title}>
          {texts?.description ? (
            <Text style={[typography.body, { color: colors.textSecondary }]}>
              {texts.description}
            </Text>
          ) : null}

          <Text style={[typography.bodyStrong, { color: colors.text }]}>
            {ko.calc.inputLabel}
          </Text>
          <Text
            accessibilityLiveRegion="polite"
            style={[
              typography.headline,
              styles.center,
              { color: colors.primary },
            ]}
          >
            {formatKstDateTime(start)}
          </Text>
          <Stepper
            label={ko.calc.date}
            onMinus={() => shift(-24)}
            onPlus={() => shift(24)}
            minusLabel={ko.calc.prevDay}
            plusLabel={ko.calc.nextDay}
          />
          <Stepper
            label={ko.calc.hour}
            onMinus={() => shift(-1)}
            onPlus={() => shift(1)}
          />
          <Stepper
            label={ko.calc.minute}
            onMinus={() => shift(-1 / 60)}
            onPlus={() => shift(1 / 60)}
            onMinusBig={() => shift(-10 / 60)}
            onPlusBig={() => shift(10 / 60)}
          />
          <Pressable
            onPress={() => setStart(nowToMinute())}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.nowBtn,
              {
                backgroundColor: pressed
                  ? colors.surfaceAlt
                  : colors.primarySoft,
                borderRadius: 10,
                minHeight: 48,
              },
            ]}
          >
            <Text style={[typography.bodyStrong, { color: colors.primary }]}>
              {ko.calc.setNow}
            </Text>
          </Pressable>
        </Card>

        <ResultCard
          urgent
          title={card('approval48')?.title}
          time={formatKstDateTime(result.approval)}
          note={card('approval48')?.note}
        />
        <ResultCard
          title={card('child72')?.title}
          time={formatKstDateTime(result.childSeparation)}
          note={card('child72')?.note}
        />
        <ResultCard
          title={card('child72Extended')?.title}
          time={
            result.extension.kind === 'available'
              ? formatKstDateTime(result.extension.deadline)
              : '-'
          }
          note={card('child72Extended')?.note}
        >
          {result.extension.kind === 'available' ? (
            <Text style={[typography.body, { color: colors.text }]}>
              {ko.calc.extensionIncluded}:{' '}
              {result.extension.days
                .map(d => `${formatKstShortDate(d.date)} ${d.name}`)
                .join(', ')}
            </Text>
          ) : null}
          {result.extension.kind === 'notApplicable' ? (
            <Text style={[typography.body, { color: colors.text }]}>
              {ko.calc.extensionNotApplicable}
            </Text>
          ) : null}
          {result.extension.kind === 'noHolidayData' ? (
            <Text style={[typography.bodyStrong, { color: colors.danger }]}>
              {ko.calc.noHolidayData(result.extension.missingYears)}
            </Text>
          ) : null}
        </ResultCard>

        <NoticeBox>
          <View style={[styles.row, { gap: spacing.sm }]}>
            <Icon name="alert" size={20} color={colors.warning} />
            <Text
              style={[
                typography.bodyStrong,
                styles.flex,
                { color: colors.text },
              ]}
            >
              {ko.calc.disclaimer}
            </Text>
          </View>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {ko.calc.holidaySource(years, updated)}
          </Text>
        </NoticeBox>
      </ScrollView>
    </Screen>
  );
}

function Stepper({
  label,
  onMinus,
  onPlus,
  onMinusBig,
  onPlusBig,
  minusLabel,
  plusLabel,
}: {
  label: string;
  onMinus: () => void;
  onPlus: () => void;
  onMinusBig?: () => void;
  onPlusBig?: () => void;
  minusLabel?: string;
  plusLabel?: string;
}) {
  const { colors, typography, spacing } = useTheme();
  return (
    <View style={[styles.row, { gap: spacing.sm }]}>
      <Text
        style={[typography.body, styles.label, { color: colors.textSecondary }]}
      >
        {label}
      </Text>
      {onMinusBig ? (
        <StepBtn text="−10" a11y={`${label} 10 빼기`} onPress={onMinusBig} />
      ) : null}
      <StepBtn
        text="−"
        a11y={minusLabel ?? `${label} 1 빼기`}
        onPress={onMinus}
      />
      <StepBtn
        text="+"
        a11y={plusLabel ?? `${label} 1 더하기`}
        onPress={onPlus}
      />
      {onPlusBig ? (
        <StepBtn text="+10" a11y={`${label} 10 더하기`} onPress={onPlusBig} />
      ) : null}
    </View>
  );
}

function StepBtn({
  text,
  a11y,
  onPress,
}: {
  text: string;
  a11y: string;
  onPress: () => void;
}) {
  const { colors, typography, radius, touch } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => [
        styles.step,
        {
          minWidth: touch.min,
          minHeight: touch.min,
          borderRadius: radius.md,
          borderColor: colors.border,
          backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
        },
      ]}
    >
      <Text style={[typography.subtitle, { color: colors.text }]}>{text}</Text>
    </Pressable>
  );
}

function ResultCard({
  title,
  time,
  note,
  urgent,
  children,
}: {
  title?: string;
  time: string;
  note?: string;
  urgent?: boolean;
  children?: React.ReactNode;
}) {
  const { colors, typography, spacing, radius } = useTheme();
  return (
    <View
      style={[
        styles.result,
        {
          backgroundColor: urgent ? colors.dangerSoft : colors.surface,
          borderColor: urgent ? colors.danger : colors.border,
          borderRadius: radius.lg,
          padding: spacing.lg,
          gap: spacing.sm,
        },
      ]}
    >
      {title ? (
        <Text style={[typography.bodyStrong, { color: colors.text }]}>
          {title}
        </Text>
      ) : null}
      <Text
        selectable
        style={[
          typography.headline,
          { color: urgent ? colors.danger : colors.primary },
        ]}
      >
        {time}
      </Text>
      {children}
      {note ? (
        <Text style={[typography.caption, { color: colors.textSecondary }]}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { textAlign: 'center' },
  label: { width: 44 },
  step: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  nowBtn: { alignItems: 'center', justifyContent: 'center' },
  result: { borderWidth: 1 },
});
