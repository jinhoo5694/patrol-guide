import { useState } from 'react';
import { View } from 'react-native';
import { Button, Field } from '../../components/krds/Form';
import { TopBar } from '../../components/TopBar';
import { useTheme } from '../../theme';
import { admin, useAdmin } from '../AdminProvider';
import type { AdminScreenProps } from '../navigation';
import { strings } from '../strings';
import { InfoRows, Page, useAction } from '../ui';

const t = strings.entry;

/** 발급 기록 하나. 소속과 계급·성명을 고치거나, 그 분기의 키가 있으면 다시 발급합니다. */
export function EntryScreen({ navigation, route }: AdminScreenProps<'Entry'>) {
  const { item } = route.params;
  const { spacing } = useTheme();
  const { state } = useAdmin();
  const { busy, run, noticeAt, warn, clear } = useAction<'save' | 'reissue'>();
  const [saved, setSaved] = useState({ dept: item.dept, name: item.name });
  const [dept, setDept] = useState(item.dept);
  const [name, setName] = useState(item.name);
  const changed = dept !== saved.dept || name !== saved.name;
  const canIssue = !!state?.keys.some(k => k.quarter === item.quarter);

  const save = () => {
    if (!name.trim()) {
      warn('save', strings.issue.nameRequired);
      return;
    }
    run('save', async () => {
      await admin().updateEntry(item.id, dept, name);
      setSaved({ dept, name });
      return t.saved;
    });
  };
  const reissue = () =>
    run('reissue', async () => {
      const issued = await admin().issue(
        item.devicePublic,
        item.quarter,
        saved.dept,
        saved.name,
      );
      navigation.replace('Issued', { issued });
    });

  return (
    <Page header={<TopBar title={t.title} showSearch={false} />}>
      <InfoRows
        rows={[
          [t.number, String(item.number)],
          [t.issuedAt, item.issuedAt],
          [strings.issue.quarter, item.quarterLabel],
          [strings.issue.deviceNumber, item.deviceNumber],
          [t.status, item.status],
        ]}
      />
      <View style={{ gap: spacing.lg }}>
        <Field
          label={strings.issue.dept}
          value={dept}
          onChangeText={text => {
            setDept(text);
            clear();
          }}
        />
        <Field
          label={strings.issue.name}
          value={name}
          onChangeText={text => {
            setName(text);
            clear();
          }}
        />
      </View>
      <View style={{ gap: spacing.sm }}>
        {changed ? (
          <Button primary label={t.save} disabled={busy} onPress={save} />
        ) : canIssue ? (
          <Button label={t.reissue} disabled={busy} onPress={reissue} />
        ) : null}
        {noticeAt('save')}
        {noticeAt('reissue')}
      </View>
    </Page>
  );
}
