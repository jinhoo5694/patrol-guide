import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button } from '../../components/krds/Form';
import { TopBar } from '../../components/TopBar';
import type { ExportedFile } from '../../specs/NativePatrolAdmin';
import { useTheme } from '../../theme';
import { admin } from '../AdminProvider';
import { ledgerQuarters } from '../ledger';
import { strings } from '../strings';
import { Body, Choice, Heading, NoticeText, Page, useAction } from '../ui';

const t = strings.export;

/** 발급 대장 내보내기: 범위를 고르고 형식 버튼을 누르면 다운로드 폴더에 저장합니다. */
export function ExportScreen() {
  const { spacing } = useTheme();
  const { busy, run, noticeAt } = useAction<'load' | 'save' | 'send'>();
  const [quarters, setQuarters] = useState<
    { quarter: string; label: string }[]
  >([]);
  const [scope, setScope] = useState('');
  const [file, setFile] = useState<ExportedFile | null>(null);

  useEffect(() => {
    run('load', async () =>
      setQuarters(ledgerQuarters(await admin().getLedger())),
    );
  }, [run]);

  const choose = (quarter: string) => {
    setScope(quarter);
    setFile(null);
  };
  const save = (format: string) =>
    run('save', async () => {
      setFile(null);
      setFile(await admin().exportLedger(format, scope));
    });

  return (
    <Page header={<TopBar title={t.title} showSearch={false} />}>
      <Body>{t.guide}</Body>
      {noticeAt('load')}
      {/* 분기가 하나뿐이면 고를 것이 없습니다 */}
      {quarters.length > 1 ? (
        <View>
          <Heading>{t.scope}</Heading>
          {[{ quarter: '', label: t.all }, ...quarters].map(q => (
            <Choice
              key={q.quarter}
              label={q.label}
              selected={scope === q.quarter}
              onPress={() => choose(q.quarter)}
            />
          ))}
        </View>
      ) : null}
      <View style={{ gap: spacing.sm }}>
        {t.formats.map(([format, label]) => (
          <Button
            key={format}
            label={label}
            disabled={busy}
            onPress={() => save(format)}
          />
        ))}
        {noticeAt('save')}
      </View>
      {file ? (
        <View style={{ gap: spacing.md }}>
          <NoticeText notice={{ text: t.saved(file.displayName) }} />
          <Button
            primary
            label={t.send}
            disabled={busy}
            onPress={() =>
              run('send', () => admin().shareFile(file.uri, file.type))
            }
          />
          {noticeAt('send')}
        </View>
      ) : null}
    </Page>
  );
}
