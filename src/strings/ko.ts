/**
 * 화면에 보이는 고정 문구는 모두 여기에 모읍니다 (기능 설계 8.2).
 * 문구를 바꿀 때는 이 파일만 고치면 됩니다.
 * 형 시제품(「관계성범죄 지역경찰 업무 매뉴얼」)의 화면 문구는 그대로 옮겼습니다.
 */
export const ko = {
  /** 앱 이름은 아직 정하지 않았습니다 (가칭). */
  appName: '현장 가이드',

  tabs: {
    home: '홈(매뉴얼)',
    compare: '한눈에 비교',
    calculator: '기한 계산기',
    rights: '권리고지',
  },

  common: {
    back: '뒤로',
    close: '닫기',
    search: '검색',
    settings: '설정',
    comingSoon: '준비 중이에요',
    comingSoonBody: '다음 단계에서 만들 기능이에요.',
  },

  header: {
    lawBase: (base: string) => `${base} 법령 기준`,
    searchPlaceholder:
      '돋보기 검색 (예: 긴급임시조치, 경고장, 48시간, 사실혼, 현장조사)',
  },

  home: {
    stepLabel: '1단계 · 범죄 유형 선택 (터치하여 진입)',
    amendmentsTitle: '최근 개정',
    toolsTitle: '현장 빠른 도구 및 전체 서류 양식',
    toolCompare: '4대 범죄 한눈에 비교',
    toolCalc: '48·72시간 기한 계산기',
    toolRights: '피해자 권리고지 큰글씨',
    toolAllForms: (n: number) => `수사 서류 양식 ${n}종 전체`,
    domainsTitle: '분야 선택',
  },

  crime: {
    stepsTitle: '현장 조치 순서',
    openForm: '양식·예시',
    lawFormLink: '관련 서류 양식·예시 보기 →',
    notFound: '이 유형을 찾을 수 없어요',
  },

  form: {
    allTitle: (n: number) => `표준 수사 서류 양식 (${n}종)`,
    allNotice:
      '각 서류를 터치하면 가상 모범 작성 예시(홍길동)와 빈 표준 서식을 전환해 보실 수 있으며, 글자 확대도 가능합니다.',
    open: '양식 열기',
    modeExample: '작성 예시 (가상사례)',
    modeBlank: '빈 표준 서식',
    modeImage: '예시 이미지',
    badgeExample: '가상 사례 모범 작성 예시 (홍길동·김미영 가상 인물)',
    badgeBlank: '표준 빈 서식 (현장 작성 참고용)',
    blankCell: '(현장 기재란)',
    tipsTitle: '현장 핵심 기재 포인트',
    requirementsTitle: '작성 요건',
    zoomOut: 'A-',
    zoomIn: 'A+',
    zoomOutLabel: '글자 작게',
    zoomInLabel: '글자 크게',
    notFound: '이 서류를 찾을 수 없어요',
  },

  calc: {
    inputLabel: '조치 시행 일시',
    setNow: '현재 시각으로 맞추기',
    date: '날짜',
    hour: '시',
    minute: '분',
    prevDay: '하루 전',
    nextDay: '하루 뒤',
    extensionIncluded: '72시간 안의 토요일·공휴일',
    extensionNotApplicable:
      '72시간 안에 토요일·공휴일이 없어 연장 대상이 아닙니다.',
    noHolidayData: (years: number[]) =>
      `${years.join('·')}년 공휴일 정보 없음 — 연장 마감을 계산하지 않습니다.`,
    holidaySource: (years: string, updated: string) =>
      `공휴일 자료: ${years}년 (확인 ${updated})`,
    disclaimer: '참고용 계산입니다. 실제 기한은 반드시 확인하세요.',
  },

  search: {
    resultCount: (n: number) => `검색 결과 ${n}건`,
    noResult:
      '일치하는 항목이 없습니다. (예: 가정폭력, 긴급임시조치, 경고장, 48시간, 사실혼)',
    toolCalcTitle: '48시간 · 72시간 기한 계산기',
    toolCalcMeta:
      '긴급임시조치·긴급응급조치 48시간 청구, 아동학대 72시간 분리 계산',
    toolRightsTitle: '피해자 권리고지 큰글씨 화면',
    toolRightsMeta: '1366, 해바라기센터, 범죄피해자 안전조치 큰글씨 안내',
    toolCompareTitle: '4대 관계성범죄 한눈에 비교표',
    toolCompareMeta: '과태료 vs 형사처벌, 현장조사 방해, 반의사불벌 여부 비교',
    tagTool: '도구',
    tagCompare: '비교',
  },

  settings: {
    title: '설정',
    fontSize: '글자 크기',
    darkMode: '다크 모드',
    comingSoon: '준비 중',
    info: '정보',
    lawBase: '법령 기준',
    contentVersion: '콘텐츠 버전',
    offline: '이 앱은 인터넷 연결 없이 동작합니다.',
  },

  status: {
    empty: '아직 등록된 가이드가 없어요',
  },

  a11y: {
    tab: (label: string) => `${label} 탭`,
    checked: '선택됨',
    expand: '펼치기',
    collapse: '접기',
  },
} as const;

export type Strings = typeof ko;
