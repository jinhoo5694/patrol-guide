import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSplash } from '../../app/splash';
import { Button, Field, TextButton } from '../../components/krds/Form';
import { ListRow } from '../../components/krds/List';
import { HeaderButton } from '../../components/TopBar';
import type { IssueTarget, QuarterKey } from '../../specs/NativePatrolAdmin';
import { useTheme } from '../../theme';
import { admin, useAdmin } from '../AdminProvider';
import { joinParts } from '../ledger';
import type { AdminScreenProps } from '../navigation';
import { strings } from '../strings';
import {
  Body,
  Heading,
  InfoRows,
  NoticeText,
  Page,
  Rows,
  useAction,
} from '../ui';

const t = strings.home;

/** 만료가 이만큼 남았을 때부터 남은 날을 함께 보여 줍니다 (일반용 앱과 같은 14일) */
const EXPIRY_NOTICE_DAYS = 14;

export function keyRow(key: QuarterKey): [string, string] {
  const k = strings.keyFile;
  return [
    key.quarterLabel,
    joinParts(
      k.until(key.lastDay),
      key.daysLeft <= EXPIRY_NOTICE_DAYS ? k.expiresIn(key.daysLeft) : '',
    ),
  ];
}

/** 첫 화면: 분기 키, 사용 신청 읽기, 발급 대장 */
export function HomeScreen({ navigation }: AdminScreenProps<'Home'>) {
  const { spacing } = useTheme();
  const splash = useSplash();
  const { state, setState, refresh } = useAdmin();
  const { busy, run, noticeAt, warn, clear } = useAction<
    'qr' | 'code' | 'folder'
  >();
  const [fallbackOpen, setFallbackOpen] = useState(false);
  const [code, setCode] = useState('');

  useFocusEffect(
    useCallback(() => {
      refresh().catch(() => {});
      // 다른 화면에 다녀오면 앞서 띄운 안내를 지웁니다 (키 파일이 없다는 안내 뒤에 키 파일을 불러온 경우 등)
      return clear;
    }, [refresh, clear]),
  );

  if (!state) {
    return null;
  }
  const { keys, reissueCount, backupFailed } = state;
  const ready = keys.length > 0;

  const open = (target: IssueTarget | null) => {
    if (target) {
      setCode('');
      setFallbackOpen(false);
      navigation.navigate('Issue', { target });
    }
  };
  const submitCode = () => {
    if (!code.trim()) {
      warn('code', t.codeRequired);
      return;
    }
    run(
      'code',
      async () => open(await admin().readRequestFromCode(code)),
      'code',
    );
  };

  return (
    <Page
      header={<Header onManage={() => navigation.navigate('Manage')} />}
      onLayout={splash.hide}
    >
      {ready ? (
        <InfoRows rows={keys.map(keyRow)} />
      ) : (
        <>
          <Body>{strings.keyFile.none}</Body>
          <Button
            primary
            label={strings.keyFile.pick}
            onPress={() => navigation.navigate('KeyFile')}
          />
        </>
      )}

      {backupFailed ? (
        <View style={{ gap: spacing.sm }}>
          <NoticeText notice={{ text: strings.backup.failed, error: true }} />
          <Button
            label={strings.backup.choose}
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
      ) : null}

      {ready ? (
        <View style={{ gap: spacing.md }}>
          <Heading>{t.request}</Heading>
          <View style={{ gap: spacing.sm }}>
            <Button
              primary
              label={t.load}
              disabled={busy}
              onPress={() =>
                run('qr', async () =>
                  open(await admin().readRequestFromGallery()),
                )
              }
            />
            <Button
              label={t.scan}
              disabled={busy}
              onPress={() =>
                run('qr', async () =>
                  open(await admin().readRequestFromCamera()),
                )
              }
            />
            {noticeAt('qr')}
          </View>
          <TextButton
            label={t.fallback}
            expanded={fallbackOpen}
            onPress={() => setFallbackOpen(o => !o)}
          />
          {fallbackOpen ? (
            <>
              <Field
                multiline
                label={t.code}
                placeholder={t.codeHint}
                value={code}
                onChangeText={text => {
                  setCode(text);
                  clear();
                }}
              />
              <Button
                label={t.submitCode}
                disabled={busy}
                onPress={submitCode}
              />
              {noticeAt('code')}
            </>
          ) : null}
        </View>
      ) : null}

      <Rows>
        {reissueCount > 0 ? (
          <ListRow
            label={t.reissue}
            sub={t.people(reissueCount)}
            onPress={() => navigation.navigate('Reissue')}
          />
        ) : null}
        <ListRow
          last
          label={t.ledger}
          onPress={() => navigation.navigate('Ledger')}
        />
      </Rows>
    </Page>
  );
}

function Header({ onManage }: { onManage: () => void }) {
  const { colors, typography, spacing, touch } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.row,
        {
          paddingTop: insets.top,
          minHeight: insets.top + touch.min + spacing.sm,
          paddingLeft: spacing.lg,
          paddingRight: spacing.xs,
          backgroundColor: colors.header,
        },
      ]}
    >
      <Text
        accessibilityRole="header"
        style={[typography.headline, styles.flex, { color: colors.onHeader }]}
      >
        {strings.appName}
      </Text>
      <HeaderButton icon="settings" label={t.manage} onPress={onManage} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
});
