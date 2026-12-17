/** 관리자 앱(매뉴얼 키발급기)의 화면 문구. 일반용 앱의 문구는 src/strings/ko.ts 입니다. */
export const strings = {
  appName: '매뉴얼 키발급기',

  steps: ['앱 비밀번호', '키 파일', '백업 폴더'],

  password: {
    createGuide: '앱을 열 때마다 입력할 비밀번호를 만들어 주세요.',
    createWarning:
      '비밀번호를 잊으면 발급 대장과 백업 파일을 열 수 없습니다. 따로 적어 보관해 주세요.',
    label: '앱 비밀번호',
    rule: '8자 이상',
    again: '앱 비밀번호 확인',
    create: '비밀번호 만들기',
    tooShort: '앱 비밀번호를 8자 이상 입력해 주세요.',
    mismatch: '두 비밀번호가 다릅니다. 다시 입력해 주세요.',
    unlock: '열기',
    required: '비밀번호를 입력해 주세요.',
    change: '앱 비밀번호 변경',
    changeGuide:
      '예전에 복사해 둔 백업 파일은 그때의 비밀번호로만 열 수 있습니다.',
    current: '현재 비밀번호',
    next: '새 비밀번호',
    nextAgain: '새 비밀번호 확인',
    submitChange: '비밀번호 변경',
    currentRequired: '현재 비밀번호를 입력해 주세요.',
    nextTooShort: '새 비밀번호를 8자 이상 입력해 주세요.',
    nextMismatch: '새 비밀번호가 서로 다릅니다. 다시 입력해 주세요.',
    changed: '앱 비밀번호를 변경했습니다.',
  },

  keyFile: {
    title: '키 파일 불러오기',
    guide: '이번 분기의 관리자 키 파일을 불러와 주세요.',
    pick: '키 파일 불러오기',
    file: '키 파일',
    password: '키 파일 비밀번호',
    open: '키 파일 열기',
    repick: '다른 파일 선택',
    /** 관리 화면에서 새 키 파일을 열었을 때 */
    opened: (quarter: string) => `${quarter} 키 파일을 열었습니다.`,
    none: '사용할 수 있는 키 파일이 없습니다. 이번 분기의 키 파일을 불러와 주세요.',
    until: (lastDay: string) => `${lastDay}까지`,
    expiresIn: (days: number) => (days > 0 ? `만료 ${days}일 전` : '오늘 만료'),
  },

  backup: {
    guide:
      '발급할 때마다 발급 대장을 이 폴더에 백업합니다. 앱을 지워도 백업 파일은 남습니다.',
    tip: '문서 폴더 안에 새 폴더를 만들어 지정해 주세요.',
    choose: '백업 폴더 지정',
    change: '백업 폴더 변경',
    failed: '발급 대장을 백업하지 못했습니다. 백업 폴더를 다시 지정해 주세요.',
    folder: '백업 폴더',
    last: '마지막 백업',
    restore: '백업 불러오기',
    restoreGuide:
      '백업 파일의 기록을 지금 발급 대장과 합칩니다. 같은 기록은 한 번만 남습니다.',
    pick: '백업 파일 선택',
    repick: '다른 파일 선택',
    file: '백업 파일',
    password: '백업할 때 쓰던 앱 비밀번호',
    restored: (added: number, updated: number, total: number) =>
      added + updated === 0
        ? `새로 불러올 기록이 없습니다. 발급 대장은 ${total}건입니다.`
        : `${added + updated}건을 불러왔습니다. 발급 대장은 ${total}건입니다.`,
  },

  home: {
    request: '사용 신청',
    load: '사용 신청 QR 불러오기',
    scan: '사용 신청 QR 스캔',
    fallback: 'QR 기능에 문제가 있으신가요?',
    code: '신청 코드',
    codeHint: '받은 코드를 붙여넣으세요',
    submitCode: '신청 코드로 계속',
    codeRequired: '신청 코드를 붙여넣어 주세요.',
    ledger: '발급 대장',
    reissue: '재발급 대상',
    people: (n: number) => `${n}명`,
    manage: '관리',
  },

  issue: {
    title: '활성화 키 발급',
    deviceNumber: '기기 번호',
    quarter: '분기',
    dept: '소속',
    name: '계급·성명',
    already: (at: string, name: string, quarter: string) =>
      `이미 발급한 기기입니다. 마지막 발급은 ${at}, ${name}, ${quarter}입니다.`,
    submit: '활성화 키 발급',
    nameRequired: '계급·성명을 입력해 주세요.',
    exclude: '재발급 대상에서 제외',
  },

  issued: {
    title: '발급 완료',
    saved: '활성화 키 QR을 갤러리에 저장했습니다. 신청자에게 보내 주세요.',
    image: (name: string, device: string) =>
      `활성화 키 QR, 수신자 ${name}, 기기 번호 ${device}`,
    send: '활성화 키 QR 보내기',
    fallback: 'QR 기능에 문제가 있으신가요?',
    copyCode: '활성화 키 코드 복사',
    codeCopied: '활성화 키 코드를 복사했습니다.',
    home: '처음으로',
  },

  reissue: {
    title: '재발급 대상',
    guide: (quarter: string) =>
      `지난 분기에 발급했고 ${quarter}에는 아직 발급하지 않은 사람입니다.`,
    empty: '재발급할 사람이 없습니다.',
  },

  ledger: {
    title: '발급 대장',
    search: '검색',
    searchHint: '소속, 이름, 기기 번호',
    count: (n: number) => `${n}건`,
    empty: '발급한 기록이 없습니다.',
    noResult: '찾는 기록이 없습니다.',
    export: '내보내기',
  },

  entry: {
    title: '발급 기록',
    number: '번호',
    issuedAt: '발급 일시',
    status: '상태',
    save: '수정 내용 저장',
    saved: '수정 내용을 저장했습니다.',
    reissue: '활성화 키 다시 발급',
  },

  export: {
    title: '내보내기',
    guide: '발급 대장을 파일로 만들어 다운로드 폴더에 저장합니다.',
    scope: '범위',
    all: '전체',
    formats: [
      ['xlsx', '엑셀 파일로 저장'],
      ['csv', 'CSV 파일로 저장'],
      ['pdf', 'PDF 파일로 저장'],
    ],
    saved: (name: string) => `다운로드 폴더에 저장했습니다. ${name}`,
    send: '파일 보내기',
  },

  manage: { title: '관리' },

  errors: {
    activationQr:
      '활성화 키 QR입니다. 신청자에게 받은 사용 신청 QR을 사용해 주세요.',
    activationCode:
      '활성화 키 코드입니다. 신청자에게 받은 신청 코드를 붙여넣어 주세요.',
    requestExpired: (quarter: string) =>
      `${quarter} 신청입니다. 끝난 분기에는 발급할 수 없습니다. 새 버전을 설치하고 다시 신청하도록 안내해 주세요.`,
    noKey: (quarter: string) =>
      `${quarter} 신청입니다. ${quarter} 키 파일을 먼저 불러와 주세요.`,
    damagedQr: '사용 신청 QR이 아닙니다. 다시 확인해 주세요.',
    truncatedCode: '코드가 일부 빠졌습니다. 전체를 다시 붙여넣어 주세요.',
    damagedCode: '코드가 맞지 않습니다. 전체를 다시 붙여넣어 주세요.',
    noQr: '사진에서 QR을 찾지 못했습니다.',
    cameraDenied:
      '카메라 권한이 없습니다. 사용 신청 QR 불러오기를 사용해 주세요.',
    cameraFailed:
      '카메라를 열지 못했습니다. 사용 신청 QR 불러오기를 사용해 주세요.',
    badPassword: '비밀번호가 맞지 않습니다.',
    wrongCurrentPassword: '현재 비밀번호가 맞지 않습니다.',
    notKeyFile: '관리자 키 파일이 아닙니다. 파일을 다시 확인해 주세요.',
    keyExpired: (quarter: string) =>
      `${quarter} 키 파일입니다. 끝난 분기의 키 파일은 사용할 수 없습니다.`,
    notBackupFile: '발급 대장 백업 파일이 아닙니다. 파일을 다시 확인해 주세요.',
    invalidInput: '소속과 계급·성명을 다시 확인해 주세요.',
    unsupportedVersion:
      '이 버전에서 읽을 수 없습니다. 관리자 앱을 새 버전으로 바꿔 주세요.',
    failed: '처리하지 못했습니다. 다시 시도해 주세요.',
  },
} as const;
