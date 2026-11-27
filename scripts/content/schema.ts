/**
 * 콘텐츠 파일 규칙 정의.
 * 규칙을 바꿀 때는 content/README.md 도 같이 고쳐 주세요.
 */

/** 이 콘텐츠를 읽을 수 있는 최소 앱 버전. 콘텐츠 형식이 바뀌어 옛 앱이 못 읽게 되면 올립니다. */
export const MIN_APP_VERSION = '0.0.1';

/** content.json 구조 버전. 앱이 구조를 해석하는 방식이 바뀌면 올립니다. */
export const SCHEMA_VERSION = 1;

export const UPDATE_LEVELS = ['중요', '주의', '참고'] as const;
export type UpdateLevel = (typeof UPDATE_LEVELS)[number];

export interface SectionRule {
  title: string;
  key: string;
  required: boolean;
}

/** 상황 파일 섹션. 이 순서대로 쓰는 것을 권장합니다. */
export const SITUATION_SECTIONS: SectionRule[] = [
  {title: '초동 조치', key: 'firstResponse', required: true},
  {title: '법적 근거', key: 'legalBasis', required: true},
  {title: '고지 멘트', key: 'notices', required: false},
  {title: '작성 서류', key: 'documents', required: false},
  {title: '현장 노하우', key: 'tips', required: false},
];

/** 소식 파일 섹션. */
export const UPDATE_SECTIONS: SectionRule[] = [
  {title: '무엇이 바뀌었나', key: 'whatChanged', required: true},
  {title: '현장에서 조심할 점', key: 'cautions', required: true},
];

export const CATEGORY_KEYS = ['id', 'title', 'summary', 'order'];
export const SITUATION_KEYS = [
  'id',
  'title',
  'summary',
  'tags',
  'forms',
  'updated',
];
export const UPDATE_KEYS = [
  'id',
  'title',
  'level',
  'effective',
  'source',
  'related',
  'expires',
  'merged',
];

/** 예시 콘텐츠 표시. 실제 배포 전에는 모두 지워야 합니다. */
export const EXAMPLE_MARKER = '[예시]';

export interface FormRef {
  file: string;
  name: string;
}

export interface Notice {
  target: string;
  text: string;
}

export interface Situation {
  id: string;
  path: string;
  title: string;
  summary: string;
  tags: string[];
  forms: FormRef[];
  updated: string;
  sections: Record<string, string>;
  notices: Notice[];
}

export interface Category {
  id: string;
  dir: string;
  title: string;
  summary: string;
  order: number;
  description: string;
  situations: Situation[];
}

export interface Update {
  id: string;
  path: string;
  title: string;
  level: UpdateLevel;
  effective: string;
  source: string;
  related: string[];
  expires: string | null;
  merged: boolean;
  sections: Record<string, string>;
}

export interface ContentBundle {
  schemaVersion: number;
  categories: Category[];
  updates: Update[];
}
