import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { ListRow } from '../../components/krds/List';
import { TopBar } from '../../components/TopBar';
import type { IssueTarget } from '../../specs/NativePatrolAdmin';
import { admin } from '../AdminProvider';
import { joinParts } from '../ledger';
import type { AdminScreenProps } from '../navigation';
import { strings } from '../strings';
import { Body, Page, Rows, useAction } from '../ui';

const t = strings.reissue;

/** 지난 분기에 발급했고 이번 분기에는 아직 발급하지 않은 사람. 한 명씩 발급하거나 제외합니다. */
export function ReissueScreen({ navigation }: AdminScreenProps<'Reissue'>) {
  const [targets, setTargets] = useState<IssueTarget[] | null>(null);
  const { run, noticeAt } = useAction<'load'>();

  useFocusEffect(
    useCallback(() => {
      run('load', async () => setTargets(await admin().getReissueTargets()));
    }, [run]),
  );

  return (
    <Page header={<TopBar title={t.title} showSearch={false} />}>
      {noticeAt('load')}
      {targets?.length === 0 ? <Body>{t.empty}</Body> : null}
      {targets?.length ? (
        <>
          <Body>{t.guide(targets[0].quarterLabel)}</Body>
          <Rows>
            {targets.map((target, i) => (
              <ListRow
                key={target.devicePublic}
                last={i === targets.length - 1}
                label={target.name}
                sub={joinParts(target.dept, target.deviceNumber)}
                onPress={() =>
                  navigation.navigate('Issue', { target, fromReissue: true })
                }
              />
            ))}
          </Rows>
        </>
      ) : null}
    </Page>
  );
}
