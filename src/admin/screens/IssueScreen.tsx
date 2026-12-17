import { useState } from 'react';
import { View } from 'react-native';
import { Button, Field, TextButton } from '../../components/krds/Form';
import { TopBar } from '../../components/TopBar';
import { ko } from '../../strings/ko';
import { useTheme } from '../../theme';
import { admin } from '../AdminProvider';
import type { AdminScreenProps } from '../navigation';
import { strings } from '../strings';
import { InfoRows, NoticeText, Page, useAction } from '../ui';

const t = strings.issue;

/** 신청 내용을 확인하고 활성화 키를 발급합니다. 소속과 계급·성명은 고칠 수 있습니다. */
export function IssueScreen({ navigation, route }: AdminScreenProps<'Issue'>) {
  const { target, fromReissue = false } = route.params;
  const { spacing } = useTheme();
  const { busy, run, noticeAt, warn, clear } = useAction<'issue' | 'exclude'>();
  const [dept, setDept] = useState(target.dept);
  const [name, setName] = useState(target.name);

  const submit = () => {
    if (!name.trim()) {
      warn('issue', t.nameRequired);
      return;
    }
    run('issue', async () => {
      const issued = await admin().issue(
        target.devicePublic,
        target.quarter,
        dept,
        name,
      );
      // 뒤로 가서 같은 신청을 한 번 더 발급하지 않도록 이 화면을 바꿉니다.
      navigation.replace('Issued', { issued });
    });
  };
  const exclude = () =>
    run('exclude', async () => {
      await admin().exclude(
        target.devicePublic,
        target.quarter,
        target.dept,
        target.name,
      );
      navigation.goBack();
    });

  return (
    <Page header={<TopBar title={t.title} showSearch={false} />}>
      <InfoRows
        rows={[
          [t.deviceNumber, target.deviceNumber],
          [t.quarter, target.quarterLabel],
        ]}
      />
      {target.lastIssuedAt && !fromReissue ? (
        <NoticeText
          notice={{
            text: t.already(
              target.lastIssuedAt,
              target.lastIssuedName,
              target.lastIssuedQuarterLabel,
            ),
          }}
        />
      ) : null}
      <View style={{ gap: spacing.lg }}>
        <Field
          label={t.dept}
          placeholder={ko.activation.deptExample}
          value={dept}
          onChangeText={text => {
            setDept(text);
            clear();
          }}
        />
        <Field
          label={t.name}
          placeholder={ko.activation.nameExample}
          value={name}
          onChangeText={text => {
            setName(text);
            clear();
          }}
        />
      </View>
      <View style={{ gap: spacing.sm }}>
        <Button primary label={t.submit} disabled={busy} onPress={submit} />
        {noticeAt('issue')}
        {fromReissue ? (
          <>
            <TextButton label={t.exclude} disabled={busy} onPress={exclude} />
            {noticeAt('exclude')}
          </>
        ) : null}
      </View>
    </Page>
  );
}
