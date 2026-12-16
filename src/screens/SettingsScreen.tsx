import { useNavigation } from '@react-navigation/native';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Card } from '../components/Card';
import { Icon } from '../components/Icon';
import { useIntro } from '../components/IntroModal';
import { AppHeader } from '../components/AppHeader';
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
  const { manifest, bundle } = useContent();
  const { openIntro } = useIntro();
  const navigation = useNavigation();
  const hasIntro = !!bundle.domains[0]?.intro;
  const [mode, setMode] = useThemeMode();
  return (
    <Screen>
      <AppHeader />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        <Text
          accessibilityRole="header"
          style={[typography.headline, { color: colors.text }]}
        >
          {ko.settings.title}
        </Text>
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
          {hasIntro ? (
            <Pressable
              onPress={openIntro}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.row,
                { gap: spacing.md, opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <Text
                style={[typography.body, styles.flex, { color: colors.text }]}
              >
                {ko.settings.introRow}
              </Text>
              <Icon name="chevronRight" color={colors.textSecondary} />
            </Pressable>
          ) : null}
          {__DEV__ ? (
            <Pressable
              onPress={() => navigation.navigate('Activation')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.row,
                { gap: spacing.md, opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <Text
                style={[typography.body, styles.flex, { color: colors.text }]}
              >
                {ko.settings.activationPreview}
              </Text>
              <Icon name="chevronRight" color={colors.textSecondary} />
            </Pressable>
          ) : null}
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
