import { DocReader } from '../components/DocReader';
import { StatusView } from '../components/StatusView';
import { TopBar } from '../components/TopBar';
import { useContent } from '../content/ContentProvider';
import { findAmendment } from '../content/selectors';
import type { RootScreenProps } from '../navigation/types';
import { ko } from '../strings/ko';
import { Screen } from './Screen';

/**
 * 최근 개정 (홈 '최근 개정' 한 줄): 그 개정 내용 본문만 보여 줍니다.
 * 본문은 content/domains/<분야>/amendments/*.md 입니다.
 */
export function AmendmentScreen({ route }: RootScreenProps<'Amendment'>) {
  const { bundle } = useContent();
  const amendment = findAmendment(bundle, route.params.amendmentId);

  if (!amendment) {
    return (
      <Screen>
        <TopBar title="" />
        <StatusView title={ko.amendment.notFound} />
      </Screen>
    );
  }

  return (
    <Screen>
      <DocReader
        header={<TopBar title={amendment.title} />}
        body={amendment.body}
      />
    </Screen>
  );
}
