/**
 * 화면에 보이는 고정 문구는 모두 여기에 모읍니다 (기능 설계 8.2).
 * 문구를 바꿀 때는 이 파일만 고치면 됩니다.
 */
export const ko = {
  /** 앱 이름은 아직 정하지 않았습니다 (가칭). */
  appName: '현장 가이드',

  tabs: {
    home: '홈',
    search: '검색',
    news: '소식',
    favorites: '즐겨찾기',
    settings: '설정',
  },

  common: {
    back: '뒤로',
    search: '검색',
    seeAll: '전체 보기',
    comingSoon: '준비 중이에요',
    comingSoonBody: '다음 단계에서 만들 화면이에요.',
  },

  home: {
    updatesTitle: '최근 변경·이슈',
    favoritesTitle: '즐겨찾기',
    categoriesTitle: '카테고리',
    recentsTitle: '최근 본 항목',
    noUpdates: '지금 알릴 소식이 없어요',
  },

  categoryList: {
    title: '카테고리',
    situationCount: (n: number) => `상황 ${n}개`,
  },

  situation: {
    updated: (date: string) => `최종 수정 ${date}`,
    favoriteAdd: '즐겨찾기에 추가',
    favoriteRemove: '즐겨찾기에서 빼기',
    jumpTo: '바로가기',
    notFound: '이 상황을 찾을 수 없어요',
    noticeTarget: (target: string) => `${target}`,
  },

  changed: {
    badge: '변경됨',
    bannerHint: '눌러서 바뀐 내용 보기',
  },

  baseDate: {
    label: (date: string) => `콘텐츠 기준 ${date}`,
    bundled: '앱에 내장된 콘텐츠',
    lastChecked: (ago: string) => `마지막 확인 ${ago}`,
  },

  status: {
    empty: '아직 등록된 가이드가 없어요',
    fileError: '파일을 열 수 없어요',
    retry: '다시 시도',
    stale: (days: number) =>
      `최신 내용이 아닐 수 있어요. 마지막 확인 ${days}일 전`,
    checkNow: '지금 확인',
    updateRequired: '새 내용을 받으려면 앱을 업데이트해 주세요',
    updated: '새 내용이 반영됐어요',
  },

  a11y: {
    level: (label: string) => `중요도 ${label}`,
    tab: (label: string) => `${label} 탭`,
  },
} as const;

export type Strings = typeof ko;
