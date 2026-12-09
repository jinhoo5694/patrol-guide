import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ListItem } from '../components/ListItem';
import { HeaderButton } from '../components/TopBar';
import { Icon } from '../components/Icon';
import { useContent } from '../content/ContentProvider';
import {
  buildSearchIndex,
  search,
  type SearchItem,
} from '../content/selectors';
import type { RootScreenProps } from '../navigation/types';
import { ko } from '../strings/ko';
import { useTheme } from '../theme';
import { Screen } from './Screen';

const MAX_RESULTS = 30;

/** 검색: 유형·처벌 법령·서류·도구 (기기 안에서만, 띄어쓰기 무시). 초성 검색은 2차 */
export function SearchScreen({ navigation }: RootScreenProps<'Search'>) {
  const { colors, typography, spacing, radius, touch } = useTheme();
  const insets = useSafeAreaInsets();
  const { bundle } = useContent();
  const [query, setQuery] = useState('');

  const index = useMemo(
    () =>
      buildSearchIndex(
        bundle,
        [
          {
            title: ko.home.toolShelter,
            meta: ko.search.toolShelterMeta,
            tag: ko.search.tagTool,
            target: { kind: 'tool', tool: 'Shelter' },
          },
          {
            title: ko.home.toolTypeDocs,
            meta: ko.search.toolTypeDocsMeta,
            tag: ko.search.tagTool,
            target: { kind: 'tool', tool: 'TypeDocs' },
          },
          {
            title: ko.home.toolAllForms,
            meta: ko.search.toolAllFormsMeta,
            tag: ko.search.tagTool,
            target: { kind: 'tool', tool: 'AllForms' },
          },
          {
            title: ko.search.toolCompareTitle,
            meta: ko.search.toolCompareMeta,
            tag: ko.search.tagCompare,
            target: { kind: 'tool', tool: 'Compare' },
          },
        ],
        ko.search.tagAmendment,
      ),
    [bundle],
  );
  const results = useMemo(() => search(index, query), [index, query]);

  const open = (item: SearchItem) => {
    const t = item.target;
    if (t.kind === 'crime') {
      navigation.navigate('Crime', { crimeId: t.crimeId, tab: t.tab });
    } else if (t.kind === 'amendment') {
      navigation.navigate('Amendment', { amendmentId: t.amendmentId });
    } else if (t.kind === 'form') {
      navigation.navigate('Form', { formId: t.formId });
    } else if (t.tool === 'AllForms') {
      navigation.navigate('AllForms');
    } else {
      navigation.navigate('Tabs', { screen: t.tool });
    }
  };

  return (
    <Screen>
      <View
        style={{
          backgroundColor: colors.header,
          paddingTop: insets.top + spacing.xs,
          paddingBottom: spacing.md,
          paddingHorizontal: spacing.xs,
        }}
      >
        <View style={[styles.row, { gap: spacing.xs }]}>
          <HeaderButton
            icon="back"
            label={ko.common.back}
            onPress={() => navigation.goBack()}
          />
          <View
            style={[
              styles.row,
              styles.flex,
              {
                backgroundColor: colors.surface,
                borderRadius: radius.md,
                minHeight: touch.min,
                paddingHorizontal: spacing.md,
                marginRight: spacing.md,
                gap: spacing.sm,
              },
            ]}
          >
            <Icon name="search" size={20} color={colors.textSecondary} />
            <TextInput
              autoFocus
              value={query}
              onChangeText={setQuery}
              placeholder={ko.header.searchPlaceholder}
              placeholderTextColor={colors.textSecondary}
              returnKeyType="search"
              accessibilityLabel={ko.common.search}
              style={[
                typography.body,
                styles.flex,
                styles.input,
                { color: colors.text },
              ]}
            />
            {query ? <HeaderClear onPress={() => setQuery('')} /> : null}
          </View>
        </View>
      </View>
      {query.trim() ? (
        <FlatList
          data={results.slice(0, MAX_RESULTS)}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(item, i) => `${item.title}-${i}`}
          ListHeaderComponent={
            <Text
              accessibilityLiveRegion="polite"
              style={[
                typography.caption,
                styles.bold,
                {
                  color: colors.textSecondary,
                  padding: spacing.lg,
                  paddingBottom: spacing.sm,
                },
              ]}
            >
              {ko.search.resultCount(results.length)}
            </Text>
          }
          ListEmptyComponent={
            <Text
              style={[
                typography.body,
                { color: colors.textSecondary, paddingHorizontal: spacing.lg },
              ]}
            >
              {ko.search.noResult}
            </Text>
          }
          ItemSeparatorComponent={Separator}
          renderItem={({ item }) => (
            <ListItem
              title={item.title}
              summary={
                item.meta.length > 80 ? `${item.meta.slice(0, 80)}…` : item.meta
              }
              meta={item.tag}
              onPress={() => open(item)}
            />
          )}
        />
      ) : null}
    </Screen>
  );
}

function Separator() {
  const { colors } = useTheme();
  return (
    <View
      style={{
        height: StyleSheet.hairlineWidth,
        backgroundColor: colors.border,
      }}
    />
  );
}

function HeaderClear({ onPress }: { onPress: () => void }) {
  const { colors, touch } = useTheme();
  return (
    <Text
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="검색어 지우기"
      style={[
        styles.clear,
        { color: colors.textSecondary, minWidth: touch.min - 8 },
      ]}
    >
      ×
    </Text>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  bold: { fontWeight: '700' },
  input: { paddingVertical: 8 },
  clear: { fontSize: 24, textAlign: 'center' },
});
