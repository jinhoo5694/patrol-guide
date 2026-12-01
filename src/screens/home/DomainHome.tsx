import { useNavigation } from '@react-navigation/native';
import { StyleSheet, Text, View } from 'react-native';
import { Accordion, ListRow, Section } from '../../components/krds/List';
import { RichText } from '../../components/RichText';
import { useContent } from '../../content/ContentProvider';
import { recentAmendments } from '../../content/selectors';
import type { Domain } from '../../content/types';
import { ko } from '../../strings/ko';
import { useTheme } from '../../theme';

/**
 * 분야 홈 (1단계). KRDS 기본 형태: 구역 제목 + 구분선 목록, 접기.
 * 형 콘텐츠(힌트, 핵심 유의 본문)는 목록에서 숨기고 상세 화면에서만 보여 줍니다.
 */
export function DomainHome({ domain }: { domain: Domain }) {
  const { colors, typography, spacing, fonts } = useTheme();
  const navigation = useNavigation();
  const { bundle } = useContent();
  const amendments = recentAmendments(domain);
  const tools = [
    {
      label: ko.home.toolCompare,
      go: () => navigation.navigate('Tabs', { screen: 'Compare' }),
    },
    {
      label: ko.home.toolCalc,
      go: () => navigation.navigate('Tabs', { screen: 'Calculator' }),
    },
    {
      label: ko.home.toolRights,
      go: () => navigation.navigate('Tabs', { screen: 'Rights' }),
    },
    {
      label: ko.home.toolAllForms(bundle.forms.length),
      go: () => navigation.navigate('AllForms'),
    },
  ];
  const bold = { fontFamily: fonts.bold };

  return (
    <View style={{ paddingBottom: spacing.xxl }}>
      {domain.principles.length > 0 ? (
        <View>
          <Accordion title={ko.home.principlesTitle} flush>
            {domain.principlesIntro ? (
              <RichText
                text={domain.principlesIntro}
                style={typography.bodySmall}
              />
            ) : null}
            {domain.principles.map((p, i) => (
              <View key={i} style={[styles.row, { gap: spacing.sm }]}>
                <Text
                  style={[
                    typography.bodySmall,
                    bold,
                    styles.num,
                    { color: colors.primary },
                  ]}
                >
                  {i + 1}.
                </Text>
                <Text
                  selectable
                  style={[
                    typography.bodySmall,
                    styles.flex,
                    { color: colors.text },
                  ]}
                >
                  <Text style={bold}>{p.title}</Text> {p.text}
                </Text>
              </View>
            ))}
          </Accordion>
        </View>
      ) : null}

      <Section title={ko.home.typesTitle}>
        {domain.crimes.map((c, i) => (
          <ListRow
            key={c.id}
            label={c.label}
            last={i === domain.crimes.length - 1}
            onPress={() => navigation.navigate('Crime', { crimeId: c.id })}
          />
        ))}
      </Section>

      {amendments.length > 0 ? (
        <Section title={ko.home.amendmentsTitle}>
          {amendments.map((c, i) => (
            <ListRow
              key={c.id}
              label={ko.home.amendmentRow(c.name)}
              icon="alert"
              iconColor={colors.warning}
              last={i === amendments.length - 1}
              onPress={() => navigation.navigate('Crime', { crimeId: c.id })}
            />
          ))}
        </Section>
      ) : null}

      <Section title={ko.home.toolsTitle}>
        {tools.map((t, i) => (
          <ListRow
            key={t.label}
            label={t.label}
            last={i === tools.length - 1}
            onPress={t.go}
          />
        ))}
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  num: { minWidth: 20 },
});
