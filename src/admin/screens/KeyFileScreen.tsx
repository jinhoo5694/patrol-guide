import { useState } from 'react';
import { View } from 'react-native';
import { Button, Field, TextButton } from '../../components/krds/Form';
import { TopBar } from '../../components/TopBar';
import type { PickedFile, QuarterKey } from '../../specs/NativePatrolAdmin';
import { useTheme } from '../../theme';
import { admin, useAdmin } from '../AdminProvider';
import { strings } from '../strings';
import { Body, InfoRows, Page, useAction } from '../ui';

const t = strings.keyFile;

/** 키 파일을 고르고 비밀번호로 엽니다. 처음 설정과 관리 화면이 함께 씁니다. */
export function KeyFileForm({
  onOpened,
}: {
  onOpened: (key: QuarterKey) => Promise<void>;
}) {
  const { spacing } = useTheme();
  const { busy, run, noticeAt, warn, clear } = useAction<'pick' | 'open'>();
  const [file, setFile] = useState<PickedFile | null>(null);
  const [password, setPassword] = useState('');
  const [done, setDone] = useState<string | null>(null);

  const pick = () =>
    run('pick', async () => {
      const picked = await admin().pickKeyFile();
      if (picked) {
        setFile(picked);
        setPassword('');
        setDone(null);
      }
    });
  const open = () => {
    if (!password) {
      warn('open', strings.password.required);
      return;
    }
    run('open', async () => {
      const key = await admin().openKeyFile(password);
      setFile(null);
      setPassword('');
      setDone(t.opened(key.quarterLabel));
      await onOpened(key);
    });
  };

  if (!file) {
    return (
      <>
        <Body>{done ?? t.guide}</Body>
        <View style={{ gap: spacing.sm }}>
          <Button primary label={t.pick} disabled={busy} onPress={pick} />
          {noticeAt('pick')}
        </View>
      </>
    );
  }
  return (
    <>
      <InfoRows rows={[[t.file, file.name]]} />
      <Field
        password
        label={t.password}
        value={password}
        onChangeText={text => {
          setPassword(text);
          clear();
        }}
        onSubmit={open}
      />
      <View style={{ gap: spacing.sm }}>
        <Button primary label={t.open} disabled={busy} onPress={open} />
        {noticeAt('open')}
        <TextButton label={t.repick} disabled={busy} onPress={pick} />
        {noticeAt('pick')}
      </View>
    </>
  );
}

/** 관리 > 키 파일 불러오기. 분기가 바뀔 때 새 키 파일을 더합니다. */
export function KeyFileScreen() {
  const { refresh } = useAdmin();
  return (
    <Page header={<TopBar title={t.title} showSearch={false} />}>
      <KeyFileForm onOpened={refresh} />
    </Page>
  );
}
