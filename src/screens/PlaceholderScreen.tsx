import { StatusView } from '../components/StatusView';
import { TopBar } from '../components/TopBar';
import { ko } from '../strings/ko';
import { Screen } from './Screen';

/** 2차에 만들 탭 화면 자리 (검색, 소식, 즐겨찾기, 설정) */
export function PlaceholderScreen({ title }: { title: string }) {
  return (
    <Screen>
      <TopBar title={title} large showSearch={false} />
      <StatusView
        icon="clock"
        title={ko.common.comingSoon}
        body={ko.common.comingSoonBody}
      />
    </Screen>
  );
}
