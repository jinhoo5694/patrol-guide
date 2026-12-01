/**
 * 콘텐츠 파일 규칙 정의 (v2, docs/05-direction-v2.md).
 * 규칙을 바꿀 때는 content/README.md 도 같이 고쳐 주세요.
 */

/** 이 콘텐츠를 읽을 수 있는 최소 앱 버전. 콘텐츠 형식이 바뀌어 옛 앱이 못 읽게 되면 올립니다. */
export const MIN_APP_VERSION = '0.0.1';

/** content.json 구조 버전. 앱이 구조를 해석하는 방식이 바뀌면 올립니다. */
export const SCHEMA_VERSION = 2;

/** 예시 콘텐츠 표시. 실제 배포 전에는 모두 지워야 합니다. */
export const EXAMPLE_MARKER = '[예시]';

/** 처벌 법령 카드 배지: 형사 / 과태료 / 안내 */
export const LAW_BADGES = ['criminal', 'fine', 'info'] as const;
export type LawBadge = (typeof LAW_BADGES)[number];

/** 유형 상세의 탭 3개 (순서 고정) */
export const TRACK_KEYS = ['unfiled', 'filed', 'laws'] as const;
export type TrackKey = (typeof TRACK_KEYS)[number];

/** 기한 계산기 카드 */
export const DEADLINE_KEYS = [
  'approval48',
  'child72',
  'child72Extended',
] as const;
export type DeadlineKey = (typeof DEADLINE_KEYS)[number];

export const DOMAIN_KEYS = [
  'id',
  'order',
  'title',
  'subtitle',
  'lawBase',
  'principlesTitle',
  'principlesSummary',
  'principles',
  'tabs',
];
export const CRIME_KEYS = ['id', 'order', 'title', 'label', 'name', 'hint'];
export const TRACK_FILE_KEYS = ['docs'];
export const FORM_KEYS = [
  'id',
  'order',
  'title',
  'subtitle',
  'category',
  'rows',
  'tips',
  'requirements',
  'image',
];

export interface Principle {
  /** 굵게 보이는 앞부분 (예: "출동 중 112 이력 조회:") */
  title: string;
  text: string;
}

export interface TabLabel {
  key: TrackKey;
  /** 줄바꿈(\n) 포함 가능 */
  label: string;
}

export interface DocRef {
  /** content/forms/<form>.yaml 의 id */
  form: string;
  title: string;
  sub: string;
}

/** 가. 미접수 시 / 나. 접수 시 */
export interface Track {
  /** 현장 조치 순서 (마크다운). 비어 있으면 앱에서 보이지 않음 */
  steps: string;
  docs: DocRef[];
}

export interface Law {
  name: string;
  badge: LawBadge;
  badgeText: string;
  statute: string;
  tip: string;
  /** 관련 서류 id */
  form: string;
}

export interface Crime {
  id: string;
  dir: string;
  order: number;
  /** 상세 화면 제목 (예: "1. 가정폭력") */
  title: string;
  /** 홈 버튼의 번호 표시 (예: "1. 가정폭력") */
  label: string;
  name: string;
  hint: string[];
  /** 핵심 유의 (굵게는 **...**) */
  alert: string;
  unfiled: Track;
  filed: Track;
  laws: Law[];
}

export interface CompareCell {
  text: string;
  badge?: 'criminal' | 'fine';
  badgeText?: string;
}

export interface CompareTable {
  title: string;
  description: string;
  columns: string[];
  rows: { type: string; cells: CompareCell[] }[];
}

export interface Diagnosis {
  title: string;
  description: string;
  items: { id: string; label: string; result: string }[];
  /** 아무것도 체크하지 않았을 때 문구 */
  empty: string;
}

export interface Rights {
  title: string;
  /** 본문 (첫 문단 + "- " 목록, 굵게는 **...**) */
  body: string;
  sizes: { size: number; label: string }[];
  defaultSize: number;
  hotlines: string[];
}

export interface DeadlineTexts {
  title: string;
  description: string;
  cards: { key: DeadlineKey; title: string; note: string }[];
}

export interface Domain {
  id: string;
  dir: string;
  order: number;
  title: string;
  subtitle: string;
  /** 법령 기준 (예: "2026.11") */
  lawBase: string;
  principlesTitle: string;
  principlesSummary: string;
  principlesIntro: string;
  principles: Principle[];
  tabs: TabLabel[];
  crimes: Crime[];
  compare: CompareTable | null;
  diagnosis: Diagnosis | null;
  rights: Rights | null;
  deadlines: DeadlineTexts | null;
}

export interface FormRow {
  /** 항목명 */
  k: string;
  /** 작성 예시 (가상 사례) */
  ex: string;
  /** 빈 서식 */
  bl: string;
}

export interface Form {
  id: string;
  /** 서류 전체 목록의 순서 */
  order: number;
  title: string;
  subtitle: string;
  category: string;
  rows: FormRow[];
  /** 현장 핵심 기재 포인트 */
  tips: string[];
  /** 작성 요건 (어떤 경우에 작성하는지) */
  requirements: string[];
  /** 예시 이미지 (content/assets/forms/ 기준 파일 이름) */
  image: string | null;
}

export interface Holiday {
  date: string;
  name: string;
}

export interface HolidayYear {
  year: number;
  /** 공휴일 자료를 마지막으로 확인한 날 */
  updated: string;
  days: Holiday[];
}

export interface ContentBundle {
  schemaVersion: number;
  domains: Domain[];
  forms: Form[];
  holidays: HolidayYear[];
}
