import { keepAll } from '../components/keepAll';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppHeader } from '../components/AppHeader';
import { Card, NoticeBox } from '../components/Card';
import { Icon } from '../components/Icon';
import { LawBadge } from '../components/LawBadge';
import { RichText, inline } from '../components/RichText';
import { StatusView } from '../components/StatusView';
import { useContent } from '../content/ContentProvider';
import type { CompareTable, Diagnosis } from '../content/types';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Screen } from './Screen';

/** 한눈에 비교: 비교표 + 교제폭력 자가진단 */
export function CompareScreen() {
  const { spacing } = useTheme();
  const { bundle } = useContent();
  const domain = bundle.domains[0];
  return (
    <Screen>
      <AppHeader />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        {domain?.compare ? <Table table={domain.compare} /> : null}
        {domain?.diagnosis ? <SelfCheck diagnosis={domain.diagnosis} /> : null}
        {!domain?.compare && !domain?.diagnosis ? (
          <StatusView title={ko.status.empty} />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const TYPE_COL = 92;
const COL = 150;

function Table({ table }: { table: CompareTable }) {
  const { colors, typography, spacing } = useTheme();
  const cellPad = { padding: spacing.sm };
  return (
    <Card title={table.title}>
      {table.description ? (
        <RichText
          text={table.description}
          style={{ color: colors.textSecondary }}
        />
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View style={[styles.table, { borderColor: colors.border }]}>
          <View style={[styles.tr, { backgroundColor: colors.surfaceAlt }]}>
            {table.columns.map((c, i) => (
              <View
                key={i}
                style={[
                  cellPad,
                  styles.cell,
                  {
                    width: i === 0 ? TYPE_COL : COL,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    typography.caption,
                    styles.bold,
                    { color: colors.text },
                  ]}
                >
                  {keepAll(c)}
                </Text>
              </View>
            ))}
          </View>
          {table.rows.map((r, i) => (
            <View key={i} style={styles.tr}>
              <View
                style={[
                  cellPad,
                  styles.cell,
                  { width: TYPE_COL, borderColor: colors.border },
                ]}
              >
                <Text
                  style={[
                    typography.caption,
                    styles.bold,
                    { color: colors.text },
                  ]}
                >
                  {keepAll(r.type)}
                </Text>
              </View>
              {r.cells.map((c, j) => (
                <View
                  key={j}
                  style={[
                    cellPad,
                    styles.cell,
                    styles.cellGap,
                    { width: COL, borderColor: colors.border },
                  ]}
                >
                  {c.badge ? (
                    <LawBadge badge={c.badge} text={c.badgeText ?? ''} />
                  ) : null}
                  <Text
                    selectable
                    style={[typography.caption, { color: colors.text }]}
                  >
                    {inline(c.text)}
                  </Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </Card>
  );
}

function SelfCheck({ diagnosis }: { diagnosis: Diagnosis }) {
  const { colors, typography, spacing, touch } = useTheme();
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const results = diagnosis.items.filter(i => picked[i.id]).map(i => i.result);
  return (
    <Card title={diagnosis.title}>
      {diagnosis.description ? (
        <Text style={[typography.body, { color: colors.textSecondary }]}>
          {diagnosis.description}
        </Text>
      ) : null}
      {diagnosis.items.map(item => {
        const on = !!picked[item.id];
        return (
          <Pressable
            key={item.id}
            onPress={() => setPicked(p => ({ ...p, [item.id]: !p[item.id] }))}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            style={[
              styles.row,
              {
                gap: spacing.md,
                minHeight: touch.min,
                paddingVertical: spacing.xs,
              },
            ]}
          >
            <Icon
              name={on ? 'checkOn' : 'checkOff'}
              size={26}
              color={colors.primary}
            />
            <Text
              style={[typography.body, styles.flex, { color: colors.text }]}
            >
              {inline(item.label)}
            </Text>
          </Pressable>
        );
      })}
      <NoticeBox tone="info">
        <Text
          accessibilityLiveRegion="polite"
          selectable
          style={[typography.body, { color: colors.text }]}
        >
          {results.length ? results.join('\n') : diagnosis.empty}
        </Text>
      </NoticeBox>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  bold: { fontWeight: '700' },
  table: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
  tr: { flexDirection: 'row' },
  cellGap: { gap: 4 },
  cell: {
    borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
