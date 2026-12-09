import { AppHeader } from '../components/AppHeader';
import { DocReader } from '../components/DocReader';
import { StatusView } from '../components/StatusView';
import { useContent } from '../content/ContentProvider';
import { ko } from '../strings/ko';
import { Screen } from './Screen';

/**
 * 임시숙소 신청 방법 (하단 탭). 본문은 content/domains/<분야>/shelter.md 입니다.
 * 제목은 본문 맨 위에 보이고, 긴 문서가 되면 목차·진행 막대가 함께 나옵니다.
 */
export function ShelterScreen() {
  const { bundle } = useContent();
  const shelter = bundle.domains[0]?.shelter;
  return (
    <Screen>
      {shelter ? (
        <DocReader
          header={<AppHeader />}
          body={`# ${shelter.title}\n\n${shelter.body}`}
          inTab
        />
      ) : (
        <>
          <AppHeader />
          <StatusView title={ko.status.empty} />
        </>
      )}
    </Screen>
  );
}
