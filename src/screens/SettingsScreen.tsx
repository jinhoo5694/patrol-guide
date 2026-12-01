import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Card } from '../components/Card';
import { TopBar } from '../components/TopBar';
import { useContent } from '../content/ContentProvider';
import { ko } from '../strings/ko';
import { useTheme, useThemeMode } from '../theme';
import { Screen } from './Screen';

/** 설정 (글자 크기는 자리만). 화면 모드는 KRDS 기본 / 고대비 */
function Row({ label, value }: { label: string; value: string }) {
  const { colors, typography, spacing } = useTheme();
  return (
    <View style={[styles.row, { gap: spacing.md }]}>
      <Text style={[typography.body, styles.flex, { color: colors.text }]}>
        {label}
      </Text>
      <Text style={[typography.body, { color: colors.textSecondary }]}>
        {value}
      </Text>
    </View>
  );
}

export function SettingsScreen() {
  const { colors, typography, spacing } = useTheme();
  const { manifest } = useContent();
  const [mode, setMode] = useThemeMode();
  return (
    <Screen>
      <TopBar title={ko.settings.title} showSearch={false} />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        <Card>
          <Row label={ko.settings.fontSize} value={ko.settings.comingSoon} />
          <Pressable
            onPress={() =>
              setMode(mode === 'highContrast' ? 'default' : 'highContrast')
            }
            accessibilityRole="switch"
            accessibilityState={{ checked: mode === 'highContrast' }}
            style={[styles.row, { gap: spacing.md }]}
          >
            <Text
              style={[typography.body, styles.flex, { color: colors.text }]}
            >
              {ko.settings.highContrast}
            </Text>
            <Switch
              value={mode === 'highContrast'}
              onValueChange={on => setMode(on ? 'highContrast' : 'default')}
              accessibilityElementsHidden
              importantForAccessibility="no"
              trackColor={{ false: colors.borderStrong, true: colors.primary }}
              thumbColor={colors.surface}
            />
          </Pressable>
        </Card>
        <Card title={ko.settings.info}>
          <Row label={ko.settings.lawBase} value={manifest.baseDate} />
          <Row
            label={ko.settings.contentVersion}
            value={manifest.contentVersion}
          />
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {ko.settings.offline}
          </Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
});
