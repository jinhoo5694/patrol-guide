import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { keepAll } from '../../components/keepAll';
import { Button, Field, TextButton } from '../../components/krds/Form';
import { TopBar } from '../../components/TopBar';
import { Screen } from '../../screens/Screen';
import type { LedgerItem } from '../../specs/NativePatrolAdmin';
import { useTheme } from '../../theme';
import { admin } from '../AdminProvider';
import { joinParts, searchLedger } from '../ledger';
import type { AdminScreenProps } from '../navigation';
import { strings } from '../strings';
import { Body, useAction } from '../ui';

const t = strings.ledger;

/** 발급 대장: 최근 것부터, 검색, 내보내기. 지우는 기능은 두지 않습니다. */
export function LedgerScreen({ navigation }: AdminScreenProps<'Ledger'>) {
  const { colors, typography, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const { run, noticeAt } = useAction<'load'>();
  const [items, setItems] = useState<LedgerItem[] | null>(null);
  const [query, setQuery] = useState('');

  useFocusEffect(
    useCallback(() => {
      run('load', async () => setItems(await admin().getLedger()));
    }, [run]),
  );

  const found = useMemo(() => searchLedger(items ?? [], query), [items, query]);
  const empty = items?.length === 0;

  return (
    <Screen>
      <TopBar title={t.title} showSearch={false} />
      <FlatList
        data={found}
        keyExtractor={item => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}
        ListHeaderComponent={
          <View style={{ padding: spacing.lg, gap: spacing.sm }}>
            {noticeAt('load')}
            {empty ? (
              <View style={{ gap: spacing.xl }}>
                <Body>{t.empty}</Body>
                <Button
                  label={strings.backup.restore}
                  onPress={() => navigation.navigate('BackupRestore')}
                />
              </View>
            ) : null}
            {items?.length ? (
              <>
                <Field
                  label={t.search}
                  placeholder={t.searchHint}
                  value={query}
                  onChangeText={setQuery}
                />
                <View style={styles.row}>
                  <Text
                    accessibilityLiveRegion="polite"
                    style={[
                      typography.bodySmall,
                      styles.flex,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {found.length ? t.count(found.length) : t.noResult}
                  </Text>
                  <TextButton
                    label={t.export}
                    onPress={() => navigation.navigate('Export')}
                  />
                </View>
              </>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <Row
            item={item}
            onPress={() => navigation.navigate('Entry', { item })}
          />
        )}
      />
    </Screen>
  );
}

function Row({ item, onPress }: { item: LedgerItem; onPress: () => void }) {
  const { colors, typography, spacing } = useTheme();
  const subtle = [typography.bodySmall, { color: colors.textSecondary }];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.row,
        styles.item,
        {
          borderColor: colors.border,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          gap: spacing.md,
          backgroundColor: pressed ? colors.surfaceAlt : colors.background,
        },
      ]}
    >
      <View style={styles.flex}>
        <Text style={[typography.label, { color: colors.text }]}>
          {keepAll(item.name)}
        </Text>
        <Text style={subtle}>{joinParts(item.dept, item.deviceNumber)}</Text>
        <Text style={subtle}>
          {joinParts(item.issuedAt, item.quarterLabel)}
        </Text>
      </View>
      <Text style={[typography.labelSmall, { color: colors.text }]}>
        {item.status}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  item: { borderTopWidth: StyleSheet.hairlineWidth },
});
