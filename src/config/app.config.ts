/**
 * 화면 구성 설정 (기능 설계 8.1).
 * 자주 바뀔 만한 것은 코드를 고치지 않고 이 파일에서 바꿉니다.
 */

/** 홈 화면 영역. 배열 순서대로 그려집니다. */
export type HomeSectionKey =
  | 'staleNotice'
  | 'updates'
  | 'favorites'
  | 'categories'
  | 'recents'
  | 'baseDate';

export interface HomeSectionConfig {
  key: HomeSectionKey;
  visible: boolean;
  /** 최대 개수 (소식, 즐겨찾기, 최근 본) */
  limit?: number;
}

export type TabKey = 'home' | 'search' | 'news' | 'favorites' | 'settings';

/** 상황 섹션 키. 콘텐츠 파일의 섹션과 짝이 맞아야 합니다 (scripts/content/schema.ts). */
export type SituationSectionKey =
  | 'firstResponse'
  | 'legalBasis'
  | 'notices'
  | 'documents'
  | 'tips';

/**
 * 섹션 표현 방식 (화면 설계 S-04)
 * - steps: 큰 번호 목록
 * - cards: 항목마다 카드 (법적 근거)
 * - notices: 고지 멘트 카드
 * - text: 일반 본문
 */
export type SectionDisplay = 'steps' | 'cards' | 'notices' | 'text';

export interface SituationSectionConfig {
  key: SituationSectionKey;
  /** 화면에 보이는 이름. 콘텐츠 파일의 제목과 달라도 됩니다. */
  title: string;
  required: boolean;
  display: SectionDisplay;
}

export type LevelTone = 'danger' | 'warning' | 'info';

export interface UpdateLevelConfig {
  /** 콘텐츠 파일의 level 값 */
  key: string;
  label: string;
  tone: LevelTone;
  /** 작을수록 위에 보입니다. */
  priority: number;
}

export const appConfig = {
  home: {
    sections: [
      { key: 'staleNotice', visible: true },
      { key: 'updates', visible: true, limit: 3 },
      { key: 'favorites', visible: true, limit: 10 },
      { key: 'categories', visible: true },
      { key: 'recents', visible: true, limit: 5 },
      { key: 'baseDate', visible: true },
    ] as HomeSectionConfig[],
  },

  /** 하단 탭 순서 */
  tabs: ['home', 'search', 'news', 'favorites', 'settings'] as TabKey[],

  /** 상황 상세 섹션 이름·순서·필수 여부 */
  situationSections: [
    {
      key: 'firstResponse',
      title: '초동 조치',
      required: true,
      display: 'steps',
    },
    { key: 'legalBasis', title: '법적 근거', required: true, display: 'cards' },
    { key: 'notices', title: '고지 멘트', required: false, display: 'notices' },
    { key: 'documents', title: '작성 서류', required: false, display: 'text' },
    { key: 'tips', title: '현장 노하우', required: false, display: 'text' },
  ] as SituationSectionConfig[],

  /** 중요도 단계. 빨강(danger)은 경고에만 씁니다. */
  updateLevels: [
    { key: '중요', label: '중요', tone: 'danger', priority: 0 },
    { key: '주의', label: '주의', tone: 'warning', priority: 1 },
    { key: '참고', label: '참고', tone: 'info', priority: 2 },
  ] as UpdateLevelConfig[],

  /** 마지막 확인 후 이 일수가 지나면 홈에 "최신 내용이 아닐 수 있어요"를 보여 줍니다. */
  staleAfterDays: 7,

  /** 최근 본 항목 최대 저장 개수 */
  recentsMax: 20,

  remote: {
    /** 콘텐츠 원격 저장소 주소 (Jinu가 정함). 비어 있으면 원격 갱신을 하지 않습니다. */
    baseUrl: '',
  },
};

export type AppConfig = typeof appConfig;
