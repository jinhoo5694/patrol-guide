import { View } from 'react-native';
import { ListRow } from '../../components/krds/List';
import { TopBar } from '../../components/TopBar';
import { useTheme } from '../../theme';
import { admin, useAdmin } from '../AdminProvider';
import type { AdminScreenProps } from '../navigation';
import { strings } from '../strings';
import { Heading, InfoRows, NoticeText, Page, Rows, useAction } from '../ui';
import { keyRow } from './HomeScreen';

const b = strings.backup;

/** 관리: 키 파일, 백업, 앱 비밀번호 */
export function ManageScreen({ navigation }: AdminScreenProps<'Manage'>) {
  const { spacing } = useTheme();
  const { state, setState } = useAdmin();
  const { run, noticeAt } = useAction<'folder'>();
  if (!state) {
    return null;
  }
  const changeFolder = () =>
    run('folder', async () => {
      const next = await admin().pickBackupFolder();
      if (next) {
        setState(next);
      }
    });
  const backupRows: [string, string][] = [[b.folder, state.backupFolder]];
  if (state.backupAt) {
    backupRows.push([b.last, state.backupAt]);
  }
  return (
    <Page header={<TopBar title={strings.manage.title} showSearch={false} />}>
      <View style={{ gap: spacing.sm }}>
        <Heading>{strings.keyFile.file}</Heading>
        <View>
          {state.keys.length ? (
            <InfoRows joined rows={state.keys.map(keyRow)} />
          ) : null}
          <Rows>
            <ListRow
              last
              label={strings.keyFile.title}
              onPress={() => navigation.navigate('KeyFile')}
            />
          </Rows>
        </View>
      </View>
      <View style={{ gap: spacing.sm }}>
        <Heading>{strings.home.ledger}</Heading>
        {state.backupFailed ? (
          <NoticeText notice={{ text: b.failed, error: true }} />
        ) : null}
        <View>
          <InfoRows joined rows={backupRows} />
          <Rows>
            <ListRow label={b.change} onPress={changeFolder} />
            <ListRow
              last
              label={b.restore}
              onPress={() => navigation.navigate('BackupRestore')}
            />
          </Rows>
        </View>
        {noticeAt('folder')}
      </View>
      <View style={{ gap: spacing.sm }}>
        <Heading>{strings.password.label}</Heading>
        <Rows>
          <ListRow
            last
            label={strings.password.change}
            onPress={() => navigation.navigate('ChangePassword')}
          />
        </Rows>
      </View>
    </Page>
  );
}
