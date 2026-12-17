/**
 * 화면에 보이는 고정 문구는 모두 여기에 모읍니다 (기능 설계 8.2).
 * 문구를 바꿀 때는 이 파일만 고치면 됩니다.
 * 형 시제품(「관계성범죄 지역경찰 업무 매뉴얼」)의 화면 문구는 그대로 옮겼습니다.
 */
export const ko = {
  /** 앱 안에서 쓰는 정식 이름. 홈 화면 아이콘 아래 이름은 짧게 "현장매뉴얼" (strings.xml app_name, iOS Info.plist) */
  appName: '관계성범죄 현장 매뉴얼',

  tabs: {
    home: '홈',
    compare: '범죄 비교',
    shelter: '임시숙소',
    typedocs: '유형별 서류',
    settings: '설정',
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
    searchPlaceholder: '유형·법령·서류 검색',
    /** 만료 14일 전부터 */
    expiresIn: (days: number) => (days > 0 ? `만료 ${days}일 전` : '오늘 만료'),
  },

  home: {
    principlesTitle: '공통 대응 6대 원칙',
    typesTitle: '범죄 유형',
    amendmentsTitle: '최근 개정',
    toolsTitle: '현장 도구',
    toolCompare: '4대 범죄 비교',
    toolShelter: '임시숙소 신청 방법',
    toolTypeDocs: '유형별 서류',
    toolAllForms: '각종 서류 양식',
    domainsTitle: '분야',
  },

  crime: {
    stepsTitle: '현장 조치 순서',
    openForm: '양식·예시',
    lawFormLink: '관련 서류 양식·예시 보기 →',
    notFound: '이 유형을 찾을 수 없어요',
  },

  amendment: {
    notFound: '이 개정 내용을 찾을 수 없어요',
    toc: '목차',
    tocOpen: '목차 보기',
    progress: '읽은 정도',
  },

  form: {
    allTitle: '각종 서류 양식',
    allNotice:
      '각 서류를 터치하면 작성 예시(가상사례)와 추후 예시 서류 첨부 공간, 핵심 기재 포인트를 확인하실 수 있습니다.',
    open: '양식 열기',
    examplesTitle: '예시 서류',
    examplesEmpty:
      '예시 서류 이미지 첨부 공간 (추후 실물 비식별화 예시 탑재란)',
    examplesOpen: '누르면 크게 볼 수 있습니다',
    badgeExample: '가상 사례 모범 작성 예시 (홍길동·김미영 가상 인물)',
    tipsTitle: '현장 핵심 기재 포인트',
    requirementsTitle: '작성 요건',
    zoomOut: 'A-',
    zoomIn: 'A+',
    zoomOutLabel: '글자 작게',
    zoomInLabel: '글자 크게',
    notFound: '이 서류를 찾을 수 없어요',
  },

  typedocs: {
    zoomOut: '축소 -',
    zoomFit: '맞춤',
    zoomIn: '확대 +',
    zoomOutLabel: '그림 축소',
    zoomFitLabel: '화면 폭에 맞춤',
    zoomInLabel: '그림 확대',
    zoomLevel: (pct: number) => `${pct}%`,
    notFound: '유형별 서류 그림이 없어요',
  },

  search: {
    resultCount: (n: number) => `검색 결과 ${n}건`,
    noResult:
      '일치하는 항목이 없습니다. (예: 가정폭력, 긴급임시조치, 경고장, 임시숙소, 사실혼)',
    toolAllFormsMeta: '서류 작성 예시 · 핵심 기재 포인트',
    toolShelterMeta: '범죄피해자 임시숙소 지원 절차 및 신청 안내',
    toolTypeDocsMeta: '가정폭력 아동학대 스토킹 교제폭력 PDA 킥스 타부서 인계',
    toolCompareTitle: '4대 관계성범죄 한눈에 비교표',
    toolCompareMeta: '과태료 vs 형사처벌, 현장조사 방해, 반의사불벌 여부 비교',
    tagTool: '현장 도구',
    tagCompare: '비교',
    tagAmendment: '최근 개정',
  },

  settings: {
    title: '설정',
    fontSize: '글자 크기',
    highContrast: '고대비 모드',
    comingSoon: '준비 중',
    info: '정보',
    lawBase: '법령 기준',
    contentVersion: '콘텐츠 버전',
    offline: '이 앱은 인터넷 연결 없이 동작합니다.',
    introRow: '제작 안내',
    deviceNumber: '기기 번호',
    expiresOn: '만료일',
  },

  /** 잠금 화면 (활성화) */
  activation: {
    appTitle: '관계성범죄 현장 매뉴얼',
    guide: '활성화한 뒤 사용할 수 있습니다.',
    deviceNumber: '기기 번호',
    dept: '소속',
    deptExample: '예: 경안지구대 순찰5팀',
    name: '계급·성명',
    nameExample: '예: 경위 홍길동',
    step: (n: number) => `${n}단계`,
    stepRequest: '사용 신청',
    stepKey: '활성화 키 입력',
    stepCurrent: '현재 단계',
    saveRequest: '사용 신청 QR 저장',
    requestSaved: '사용 신청 QR을 갤러리에 저장했습니다.',
    requestFailed: '저장하지 못했습니다. 다시 시도해 주세요.',
    nameRequired: '계급·성명을 입력해 주세요.',
    invalidInput: '소속과 계급·성명을 다시 확인해 주세요.',
    infoFailed: '기기 번호를 불러오지 못했습니다.',
    keyGuide: '저장한 QR을 관리자에게 보내고, 받은 활성화 키 QR을 불러오세요.',
    keyGuideForCode:
      '복사한 코드를 관리자에게 보내고, 받은 활성화 키를 입력하세요.',
    loadApproval: '활성화 키 QR 불러오기',
    scanApproval: '활성화 키 QR 스캔',
    saveRequestAgain: '신청 QR 다시 저장',
    editRequest: '입력 내용 수정',
    fallback: 'QR 기능에 문제가 있으신가요?',
    copyRequestCode: '신청 코드 복사',
    codeCopied: '신청 코드를 복사했습니다.',
    codeCopyFailed: '복사하지 못했습니다. 다시 시도해 주세요.',
    approvalCode: '활성화 키 코드',
    approvalCodeHint: '받은 코드를 붙여넣으세요',
    submitApprovalCode: '활성화 키 코드로 활성화',
    codeRequired: '활성화 키 코드를 붙여넣어 주세요.',
    /** 활성화 키를 넣어도 열 수 없는 상태 */
    blocked: {
      EXPIRED: '사용 기간이 끝났습니다. 새 버전을 설치해 주세요.',
      CLOCK_BACK:
        '휴대폰의 날짜와 시각이 맞지 않습니다. 휴대폰 설정에서 바로잡은 뒤 다시 열어 주세요.',
      FAILED: '앱을 열지 못했습니다. 앱을 닫고 다시 실행해 주세요.',
    },
    /** 활성화에 실패한 이유 (src/activation/errors.ts) */
    errors: {
      requestQr:
        '사용 신청 QR입니다. 관리자에게 받은 활성화 키 QR을 사용해 주세요.',
      requestCode:
        '신청 코드입니다. 관리자에게 받은 활성화 키 코드를 붙여넣어 주세요.',
      wrongDevice:
        '다른 휴대폰의 활성화 키입니다. 기기 번호가 같은지 확인해 주세요.',
      wrongQuarter:
        '다른 분기의 활성화 키입니다. 이번 분기의 활성화 키를 받아 주세요.',
      unsupportedVersion:
        '이 버전에서 쓸 수 없는 활성화 키입니다. 새 버전을 설치해 주세요.',
      authFailed:
        '사용할 수 없는 활성화 키입니다. 관리자에게 다시 요청해 주세요.',
      damagedQr: '활성화 키 QR이 아닙니다. 다시 확인해 주세요.',
      truncatedCode: '코드가 일부 빠졌습니다. 전체를 다시 붙여넣어 주세요.',
      damagedCode: '코드가 맞지 않습니다. 전체를 다시 붙여넣어 주세요.',
      noQr: '사진에서 QR을 찾지 못했습니다.',
      cameraDenied:
        '카메라 권한이 없습니다. 활성화 키 QR 불러오기를 사용해 주세요.',
      cameraFailed:
        '카메라를 열지 못했습니다. 활성화 키 QR 불러오기를 사용해 주세요.',
      failed: '활성화하지 못했습니다. 다시 시도해 주세요.',
    },
    period: (quarter: string, lastDay: string) => `${quarter} · ${lastDay}까지`,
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
