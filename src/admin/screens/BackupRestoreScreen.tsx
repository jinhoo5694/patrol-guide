import { useState } from 'react';
import { View } from 'react-native';
import { Button, Field, TextButton } from '../../components/krds/Form';
import { TopBar } from '../../components/TopBar';
import type { PickedFile } from '../../specs/NativePatrolAdmin';
import { useTheme } from '../../theme';
import { admin, useAdmin } from '../AdminProvider';
import { strings } from '../strings';
import { Body, InfoRows, Page, useAction } from '../ui';

const t = strings.backup;

/** 백업 파일을 지금 발급 대장과 합칩니다. 다른 설치에서 만든 백업이면 그때의 비밀번호를 묻습니다. */
export function BackupRestoreScreen() {
  const { spacing } = useTheme();
  const { refresh } = useAdmin();
  const { busy, run, noticeAt, warn, clear } = useAction<'pick' | 'restore'>();
  const [file, setFile] = useState<PickedFile | null>(null);
  const [password, setPassword] = useState('');

  const restore = async (secret: string) => {
    const { added, updated, total } = await admin().restoreBackup(secret);
    setFile(null);
    setPassword('');
    await refresh();
    return t.restored(added, updated, total);
  };
  const pick = () =>
    run('pick', async () => {
      const picked = await admin().pickBackupFile();
      if (!picked) {
        return;
      }
      if (!picked.needsPassword) {
        return restore('');
      }
      setFile(picked);
      setPassword('');
    });
  const submit = () => {
    if (!password) {
      warn('restore', strings.password.required);
      return;
    }
    // 끝나면 파일 고르기 자리로 돌아가므로 결과도 그 자리에 보여 줍니다.
    run('restore', () => restore(password));
  };

  return (
    <Page header={<TopBar title={t.restore} showSearch={false} />}>
      <Body>{t.restoreGuide}</Body>
      {file ? (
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
            onSubmit={submit}
          />
          <View style={{ gap: spacing.sm }}>
            <Button
              primary
              label={t.restore}
              disabled={busy}
              onPress={submit}
            />
            {noticeAt('restore')}
            <TextButton label={t.repick} disabled={busy} onPress={pick} />
            {noticeAt('pick')}
          </View>
        </>
      ) : (
        <View style={{ gap: spacing.sm }}>
          <Button primary label={t.pick} disabled={busy} onPress={pick} />
          {noticeAt('pick')}
          {noticeAt('restore')}
        </View>
      )}
    </Page>
  );
}
