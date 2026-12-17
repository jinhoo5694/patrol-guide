import { useState } from 'react';
import { View } from 'react-native';
import { Button, Field } from '../../components/krds/Form';
import { TopBar } from '../../components/TopBar';
import { useTheme } from '../../theme';
import { admin, useAdmin } from '../AdminProvider';
import { strings } from '../strings';
import { Body, NoticeText, Page, useAction } from '../ui';
import { MIN_PASSWORD } from './StartScreens';

const t = strings.password;

/** 앱 비밀번호 변경. 발급 대장, 분기 키, 백업 파일을 새 비밀번호로 다시 잠급니다. */
export function ChangePasswordScreen() {
  const { spacing } = useTheme();
  const { setState } = useAdmin();
  const { busy, run, noticeAt, warn, clear } = useAction<'change'>();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [backupFailed, setBackupFailed] = useState(false);

  const submit = () => {
    if (!current) {
      warn('change', t.currentRequired);
    } else if (next.length < MIN_PASSWORD) {
      warn('change', t.nextTooShort);
    } else if (next !== again) {
      warn('change', t.nextMismatch);
    } else {
      run('change', async () => {
        const state = await admin().changePassword(current, next);
        setState(state);
        setBackupFailed(state.backupFailed);
        setCurrent('');
        setNext('');
        setAgain('');
        return t.changed;
      });
    }
  };
  const edit = (set: (text: string) => void) => (text: string) => {
    set(text);
    setBackupFailed(false);
    clear();
  };

  return (
    <Page header={<TopBar title={t.change} showSearch={false} />}>
      <Body>{t.changeGuide}</Body>
      <View style={{ gap: spacing.lg }}>
        <Field
          password
          label={t.current}
          value={current}
          onChangeText={edit(setCurrent)}
        />
        <Field
          password
          label={t.next}
          placeholder={t.rule}
          value={next}
          onChangeText={edit(setNext)}
        />
        <Field
          password
          label={t.nextAgain}
          value={again}
          onChangeText={edit(setAgain)}
          onSubmit={submit}
        />
      </View>
      <View style={{ gap: spacing.sm }}>
        <Button
          primary
          label={t.submitChange}
          disabled={busy}
          onPress={submit}
        />
        {noticeAt('change')}
        {backupFailed ? (
          <NoticeText notice={{ text: strings.backup.failed, error: true }} />
        ) : null}
      </View>
    </Page>
  );
}
