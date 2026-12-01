/**
 * 디자인 토큰. 색·글자 크기·간격·모서리는 모두 여기서만 정합니다.
 * CI나 색을 바꿀 때는 이 파일만 고치면 됩니다 (기능 설계 8.2).
 */

/** 경찰청 전용 색상 (docs/04-ci.md 3.3) */
export const brand = {
  blue: '#0054A6',
  yellow: '#FFCB05',
  red: '#ED1B2F',
  brown: '#A4681D',
} as const;

export interface ColorTokens {
  /** 화면 바탕 */
  background: string;
  /** 카드·목록 바탕 */
  surface: string;
  /** 칩·눌린 상태 등 살짝 다른 바탕 */
  surfaceAlt: string;
  border: string;
  text: string;
  textSecondary: string;
  /** 주색 (경찰청 파랑 기준) */
  primary: string;
  onPrimary: string;
  primarySoft: string;
  /** 중요 표시 전용. 경고 외에는 쓰지 않습니다. */
  danger: string;
  dangerSoft: string;
  /** 주의 표시 */
  warning: string;
  warningSoft: string;
  /** 고지 멘트 카드 */
  noticeBackground: string;
  noticeAccent: string;
  tabInactive: string;
  /** 상단 머리 영역 (경찰청 파랑) */
  header: string;
  onHeader: string;
  onHeaderSubtle: string;
  /** 상태바 아이콘 색 */
  statusBar: 'dark-content' | 'light-content';
}

export const lightColors: ColorTokens = {
  background: '#F4F6F9',
  surface: '#FFFFFF',
  surfaceAlt: '#E9EEF4',
  border: '#D3DAE2',
  text: '#1B1E22',
  textSecondary: '#4B5260',
  primary: brand.blue,
  onPrimary: '#FFFFFF',
  primarySoft: '#E3EDF8',
  // 브랜드 빨강(#ED1B2F)은 흰 바탕 글자 대비가 4.5:1에 못 미쳐서 글자용은 조금 진하게 씁니다.
  danger: '#C8102E',
  dangerSoft: '#FDEBED',
  warning: '#6B5300',
  warningSoft: '#FFF4CC',
  noticeBackground: '#FFF8DC',
  noticeAccent: brand.brown,
  tabInactive: '#5F6672',
  header: brand.blue,
  onHeader: '#FFFFFF',
  onHeaderSubtle: '#D6E4F5',
  statusBar: 'light-content',
};

export const darkColors: ColorTokens = {
  background: '#111316',
  surface: '#1B1E23',
  surfaceAlt: '#262A31',
  border: '#373D46',
  text: '#F1F3F5',
  textSecondary: '#B6BCC5',
  // 어두운 바탕에서 읽히도록 밝힌 파랑
  primary: '#7DB3FF',
  onPrimary: '#0A1A30',
  primarySoft: '#1B2D47',
  danger: '#FF7A85',
  dangerSoft: '#3B1D22',
  warning: '#FFD84D',
  warningSoft: '#3A3212',
  noticeBackground: '#2A2516',
  noticeAccent: '#E0A85A',
  tabInactive: '#9AA1AB',
  // 어두운 화면에서 눈부시지 않도록 경찰청 파랑을 낮춘 색
  header: '#0B2E57',
  onHeader: '#FFFFFF',
  onHeaderSubtle: '#B9CBE3',
  statusBar: 'light-content',
};

/**
 * 글자 크기 단계 (dp). 시스템 글자 크기 설정은 React Native가 자동으로 곱해 줍니다.
 * 줄 높이는 글자 크기의 약 1.5배.
 */
export const typography = {
  caption: { fontSize: 13, lineHeight: 19 },
  body: { fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: '700' as const },
  subtitle: { fontSize: 18, lineHeight: 26, fontWeight: '700' as const },
  title: { fontSize: 20, lineHeight: 28, fontWeight: '700' as const },
  headline: { fontSize: 24, lineHeight: 32, fontWeight: '700' as const },
  /** 고지 멘트 본문 (크게 읽기) */
  notice: { fontSize: 20, lineHeight: 30, fontWeight: '600' as const },
  /** 초동 조치 번호 */
  stepNumber: { fontSize: 20, lineHeight: 28, fontWeight: '800' as const },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  pill: 999,
} as const;

/** 최소 터치 영역 (KRDS·안드로이드 권장 48dp) */
export const touch = {
  min: 48,
} as const;

export interface Theme {
  dark: boolean;
  colors: ColorTokens;
  typography: typeof typography;
  spacing: typeof spacing;
  radius: typeof radius;
  touch: typeof touch;
}

export const lightTheme: Theme = {
  dark: false,
  colors: lightColors,
  typography,
  spacing,
  radius,
  touch,
};

export const darkTheme: Theme = {
  dark: true,
  colors: darkColors,
  typography,
  spacing,
  radius,
  touch,
};
