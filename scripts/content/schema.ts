/**
 * 콘텐츠 파일 규칙 정의 (v2, docs/05-direction-v2.md).
 * 규칙을 바꿀 때는 content/README.md 도 같이 고쳐 주세요.
 */

/** 이 콘텐츠를 읽을 수 있는 최소 앱 버전. 콘텐츠 형식이 바뀌어 옛 앱이 못 읽게 되면 올립니다. */
export const MIN_APP_VERSION = '0.0.1';

/** content.json 구조 버전. 앱이 구조를 해석하는 방식이 바뀌면 올립니다. */
export const SCHEMA_VERSION = 4;

/** 예시 콘텐츠 표시. 실제 배포 전에는 모두 지워야 합니다. */
export const EXAMPLE_MARKER = '[예시]';

/** 처벌 법령 카드 배지: 형사 / 과태료 / 안내 */
export const LAW_BADGES = ['criminal', 'fine', 'info'] as const;
export type LawBadge = (typeof LAW_BADGES)[number];

/** 유형 상세의 탭 3개 (순서 고정) */
export const TRACK_KEYS = ['unfiled', 'filed', 'laws'] as const;
export type TrackKey = (typeof TRACK_KEYS)[number];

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
  'amendmentsTitle',
];
export const INTRO_KEYS = ['maker', 'credits', 'button'];
export const SHELTER_KEYS = ['title'];
export const TYPEDOCS_KEYS = ['title', 'caption'];
export const AMENDMENT_KEYS = ['id', 'order', 'crime', 'title', 'summary'];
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
  'examples',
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
  /** (선택) 팁 아래 ※ 덧붙임 한 줄 */
  note: string;
  /** 관련 서류 id (빈 글자면 링크 없음) */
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

/** 첫 실행 안내 팝업 (intro.md) */
export interface Intro {
  /** 제작 기관 한 줄 */
  maker: string;
  credits: { role: string; names: string }[];
  /** 본문 한 문단 */
  body: string;
  /** 닫기 버튼 문구 */
  button: string;
}

/** 홈 '최근 개정' 한 줄 (amendments/*.md). 누르면 본문만 보이는 화면이 열립니다. */
export interface Amendment {
  id: string;
  order: number;
  /** 관련 유형 id (crimes/ 의 _crime.md id) */
  crime: string;
  /** 목록 제목이자 화면 제목 (예: "가정폭력 핵심 유의") */
  title: string;
  /** 목록 아래 줄 (예: "가정폭력방지법 출입·조사방해죄 신설 (’26.7.8. 시행)") */
  summary: string;
  /** 본문 (마크다운: ## 제목, - 목록, > 상자, | 표 |) */
  body: string;
}

/** 임시숙소 신청 방법 (shelter.md) */
export interface Shelter {
  title: string;
  /** 본문 (마크다운) */
  body: string;
}

/** 유형별 서류 (typedocs.md + content/assets/typedocs/typedocs.png) */
export interface TypeDocs {
  title: string;
  /** 그림 위 한 줄 설명 */
  caption: string;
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
  /** 임시숙소 신청 방법 (없으면 null) */
  shelter: Shelter | null;
  /** 유형별 서류 (없으면 null) */
  typeDocs: TypeDocs | null;
  intro: Intro | null;
  /** 홈 '최근 개정' 구역 제목 (비어 있으면 앱 기본 문구) */
  amendmentsTitle: string;
  /** 홈 '최근 개정' 목록 (order 순). 비어 있으면 구역이 보이지 않음 */
  amendments: Amendment[];
}

export interface FormRow {
  /** 항목명 */
  k: string;
  /** 작성 예시 (가상 사례) */
  ex: string;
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
  /** 예시 서류 그림 (작성 예시 아래 '예시 서류'에 차례로 보임) */
  examples: FormExample[];
}

export interface FormExample {
  /** content/assets/forms/ 기준 경로 (예: warning/dv.png) */
  file: string;
  /** 그림 위 한 줄 (예: "가정폭력 · 교제폭력") */
  caption: string;
}

export interface ContentBundle {
  schemaVersion: number;
  domains: Domain[];
  forms: Form[];
}
