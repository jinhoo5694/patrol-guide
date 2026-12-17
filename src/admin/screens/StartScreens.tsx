import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useSplash } from '../../app/splash';
import { Button, Field, Steps } from '../../components/krds/Form';
import { keepAll } from '../../components/keepAll';
import { useTheme } from '../../theme';
import { admin, useAdmin } from '../AdminProvider';
import { strings } from '../strings';
import { Body, Page, useAction } from '../ui';
import { KeyFileForm } from './KeyFileScreen';

const emblem = require('../../../assets/brand/police-emblem.png');

/** 앱 비밀번호의 최소 길이 (AdminVault.MIN_PASSWORD) */
export const MIN_PASSWORD = 8;

/** 처음 설정과 잠금 화면의 머리: 마크와 앱 이름 */
function Brand() {
  const { colors, typography, spacing } = useTheme();
  return (
    <View style={[styles.center, { gap: spacing.sm, paddingTop: spacing.xl }]}>
      <Image
        source={emblem}
        style={styles.emblem}
        accessibilityIgnoresInvertColors
      />
      <Text
        accessibilityRole="header"
        style={[typography.headline, { color: colors.text }]}
      >
        {keepAll(strings.appName)}
      </Text>
    </View>
  );
}

/** 처음 한 번: 앱 비밀번호 만들기 */
export function CreatePasswordScreen() {
  const { spacing } = useTheme();
  const { setState } = useAdmin();
  const splash = useSplash();
  const { busy, run, noticeAt, warn, clear } = useAction<'create'>();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const t = strings.password;

  const submit = () => {
    if (password.length < MIN_PASSWORD) {
      warn('create', t.tooShort);
    } else if (password !== again) {
      warn('create', t.mismatch);
    } else {
      run('create', async () =>
        setState(await admin().createPassword(password)),
      );
    }
  };
  const edit = (set: (text: string) => void) => (text: string) => {
    set(text);
    clear();
  };

  return (
    <Page onLayout={splash.hide}>
      <Brand />
      <Steps labels={strings.steps} current={1} />
      <View style={{ gap: spacing.sm }}>
        <Body>{t.createGuide}</Body>
        <Body>{t.createWarning}</Body>
      </View>
      <View style={{ gap: spacing.lg }}>
        <Field
          password
          label={t.label}
          placeholder={t.rule}
          value={password}
          onChangeText={edit(setPassword)}
        />
        <Field
          password
          label={t.again}
          value={again}
          onChangeText={edit(setAgain)}
          onSubmit={submit}
        />
      </View>
      <View style={{ gap: spacing.sm }}>
        <Button primary label={t.create} disabled={busy} onPress={submit} />
        {noticeAt('create')}
      </View>
    </Page>
  );
}

/** 앱을 열 때마다: 앱 비밀번호 입력 */
export function UnlockScreen() {
  const { spacing } = useTheme();
  const { setState } = useAdmin();
  const splash = useSplash();
  const { busy, run, noticeAt, warn, clear } = useAction<'unlock'>();
  const [password, setPassword] = useState('');
  const t = strings.password;

  const submit = () => {
    if (!password) {
      warn('unlock', t.required);
      return;
    }
    run('unlock', async () => setState(await admin().unlock(password)));
  };

  return (
    <Page onLayout={splash.hide}>
      <Brand />
      <Field
        password
        label={t.label}
        value={password}
        onChangeText={text => {
          setPassword(text);
          clear();
        }}
        onSubmit={submit}
      />
      <View style={{ gap: spacing.sm }}>
        <Button primary label={t.unlock} disabled={busy} onPress={submit} />
        {noticeAt('unlock')}
      </View>
    </Page>
  );
}

/** 처음 설정 2단계: 관리자 키 파일 */
export function SetupKeyScreen() {
  const { refresh } = useAdmin();
  const splash = useSplash();
  return (
    <Page onLayout={splash.hide}>
      <Brand />
      <Steps labels={strings.steps} current={2} />
      <KeyFileForm onOpened={refresh} />
    </Page>
  );
}

/** 처음 설정 3단계: 백업 폴더 */
export function SetupBackupScreen() {
  const { spacing } = useTheme();
  const { setState } = useAdmin();
  const splash = useSplash();
  const { busy, run, noticeAt } = useAction<'folder'>();
  const t = strings.backup;
  return (
    <Page onLayout={splash.hide}>
      <Brand />
      <Steps labels={strings.steps} current={3} />
      <View style={{ gap: spacing.sm }}>
        <Body>{t.guide}</Body>
        <Body>{t.tip}</Body>
      </View>
      <View style={{ gap: spacing.sm }}>
        <Button
          primary
          label={t.choose}
          disabled={busy}
          onPress={() =>
            run('folder', async () => {
              const next = await admin().pickBackupFolder();
              if (next) {
                setState(next);
              }
            })
          }
        />
        {noticeAt('folder')}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  /** 경찰 독수리 마크 (가로:세로 약 1.6:1) */
  emblem: { width: 72, height: 45 },
});
