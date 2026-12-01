/**
 * 디자인 토큰: KRDS(디지털 정부서비스 UI/UX 가이드라인) 토큰을 그대로 씁니다.
 * 출처: github.com/KRDS-uiux/krds-uiux resources/css/token/krds_tokens.css (2024-12-09 생성본)
 *
 * KRDS와 다른 점은 하나뿐입니다: 주색(primary)을 경찰청 파랑 #0054A6으로 바꿨습니다.
 * (KRDS 기본 주색 #256EF4 대신. 옅은 단계는 같은 비율로 흰색과 섞어 만들었습니다.)
 * KRDS에는 다크 모드가 없고 고대비 모드(MODE-HIGH-CONTRAST)만 있어서 두 가지만 둡니다.
 */

/** 경찰청 전용 색상 (docs/04-ci.md 3.3) */
export const brand = {
  blue: '#0054A6',
  yellow: '#FFCB05',
  red: '#ED1B2F',
  brown: '#A4681D',
} as const;

/** KRDS PRIMITIVE gray */
const gray = {
  0: '#ffffff',
  5: '#f4f5f6',
  10: '#e6e8ea',
  20: '#cdd1d5',
  30: '#b1b8be',
  40: '#8a949e',
  50: '#6d7882',
  60: '#58616a',
  70: '#464c53',
  80: '#33363d',
  90: '#1e2124',
  95: '#131416',
  100: '#000000',
} as const;

/** 주색 단계 (경찰청 파랑 기준) */
const primary = {
  5: '#ebf1f8', // 흰색 92%
  10: '#d9e5f2', // 흰색 85%
  20: '#b3cbe4', // 흰색 70%
  50: brand.blue,
  60: '#00478d', // 검정 15%
  95: '#000c18', // 검정 92% (고대비 바탕)
} as const;

export interface ColorTokens {
  /** 화면 바탕 (KRDS background-white) */
  background: string;
  /** 표면 (surface-white) */
  surface: string;
  /** 옅은 회색 표면 (surface-gray-subtler) */
  surfaceAlt: string;
  /** 구분선 (border-gray-light) */
  border: string;
  /** 진한 테두리 (border-gray) */
  borderStrong: string;
  /** 본문 (text-basic) */
  text: string;
  /** 보조 글자 (text-subtle) */
  textSecondary: string;
  /** 주색: 버튼·링크·선택 표시 */
  primary: string;
  /** 주색 위 글자 */
  onPrimary: string;
  /** 주색 옅은 바탕 (surface-primary-subtler) */
  primarySoft: string;
  /** 위험 (text-danger / surface-danger-subtler) */
  danger: string;
  dangerSoft: string;
  /** 경고 (text-warning / surface-warning-subtler) */
  warning: string;
  warningSoft: string;
  /** 안내 (text-information / surface-information-subtler) */
  info: string;
  infoSoft: string;
  /** 예전 이름 (다른 화면 정리 전까지 유지) */
  noticeBackground: string;
  noticeAccent: string;
  /** 선택 안 된 탭 (text-subtle 계열) */
  tabInactive: string;
  /** 상단 머리 영역: KRDS 헤더는 흰 바탕 */
  header: string;
  onHeader: string;
  onHeaderSubtle: string;
  /** 상태바 아이콘 색 */
  statusBar: 'dark-content' | 'light-content';
}

/** KRDS MODE-LIGHT */
export const lightColors: ColorTokens = {
  background: gray[0],
  surface: gray[0],
  surfaceAlt: gray[5],
  border: gray[20],
  borderStrong: gray[30],
  text: gray[90],
  textSecondary: gray[70],
  primary: primary[50],
  onPrimary: gray[0],
  primarySoft: primary[5],
  danger: '#bd2c0f',
  dangerSoft: '#fdefec',
  warning: '#8a5c00',
  warningSoft: '#fff3db',
  info: '#096ab3',
  infoSoft: '#e7f4fe',
  noticeBackground: '#fff3db',
  noticeAccent: '#8a5c00',
  tabInactive: gray[60],
  header: gray[0],
  onHeader: gray[90],
  onHeaderSubtle: gray[70],
  statusBar: 'dark-content',
};

/** KRDS MODE-HIGH-CONTRAST */
export const highContrastColors: ColorTokens = {
  background: gray[100],
  surface: gray[100],
  surfaceAlt: gray[95],
  border: gray[80],
  borderStrong: gray[70],
  text: gray[5],
  textSecondary: gray[20],
  primary: primary[20],
  onPrimary: gray[100],
  primarySoft: primary[95],
  danger: '#f7afa1',
  dangerSoft: '#260903',
  warning: '#ffc95c',
  warningSoft: '#241800',
  info: '#9ed2fa',
  infoSoft: '#021a2c',
  noticeBackground: '#241800',
  noticeAccent: '#ffc95c',
  tabInactive: gray[20],
  header: gray[100],
  onHeader: gray[5],
  onHeaderSubtle: gray[20],
  statusBar: 'light-content',
};

/** Pretendard GOV (KRDS 공식 글꼴). 굵기마다 파일이 달라서 굵기는 글꼴 이름으로 고릅니다. */
export const fonts = {
  regular: 'PretendardGOV-Regular',
  medium: 'PretendardGOV-Medium',
  bold: 'PretendardGOV-Bold',
} as const;

/** 줄 높이: KRDS 본문 150% */
const lh = (size: number) => Math.round(size * 1.5);

/**
 * 글자 크기: KRDS RESPONSIVE-MOBILE (1rem = 10px).
 * 시스템 글자 크기 설정은 React Native가 자동으로 곱해 줍니다.
 */
export const typography = {
  /** body-xsmall 13 */
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: lh(13) },
  /** body-small 15 */
  bodySmall: { fontFamily: fonts.regular, fontSize: 15, lineHeight: lh(15) },
  /** body-medium 17 */
  body: { fontFamily: fonts.regular, fontSize: 17, lineHeight: lh(17) },
  bodyStrong: { fontFamily: fonts.bold, fontSize: 17, lineHeight: lh(17) },
  /** label-medium 17 */
  label: { fontFamily: fonts.medium, fontSize: 17, lineHeight: lh(17) },
  /** label-small 15 */
  labelSmall: { fontFamily: fonts.medium, fontSize: 15, lineHeight: lh(15) },
  /** heading-xsmall 17 */
  subtitle: { fontFamily: fonts.bold, fontSize: 17, lineHeight: lh(17) },
  /** heading-small 19 */
  title: { fontFamily: fonts.bold, fontSize: 19, lineHeight: lh(19) },
  /** heading-medium 22 */
  headline: { fontFamily: fonts.bold, fontSize: 22, lineHeight: lh(22) },
  /** 고지 멘트 (body-large 19) */
  notice: { fontFamily: fonts.medium, fontSize: 19, lineHeight: lh(19) },
  /** 번호 */
  stepNumber: { fontFamily: fonts.bold, fontSize: 17, lineHeight: lh(17) },
} as const;

/** 간격: KRDS number 단계 (number-3 4 / 5 8 / 7 12 / 8 16 / 10 24 / 12 32) */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

/** 모서리: KRDS radius (small 4 / medium 6 / large 10 / xlarge 12) */
export const radius = {
  sm: 4,
  md: 6,
  lg: 10,
  xl: 12,
  pill: 999,
} as const;

/** 최소 터치 높이: KRDS size-height-7 (48) */
export const touch = {
  min: 48,
} as const;

export type ThemeMode = 'default' | 'highContrast';

export interface Theme {
  mode: ThemeMode;
  /** 예전 다크 모드 판별용 이름. 고대비 모드일 때 true */
  dark: boolean;
  colors: ColorTokens;
  fonts: typeof fonts;
  typography: typeof typography;
  spacing: typeof spacing;
  radius: typeof radius;
  touch: typeof touch;
}

const base = { fonts, typography, spacing, radius, touch };

export const defaultTheme: Theme = {
  mode: 'default',
  dark: false,
  colors: lightColors,
  ...base,
};

export const highContrastTheme: Theme = {
  mode: 'highContrast',
  dark: true,
  colors: highContrastColors,
  ...base,
};
