/**
 * 화면 구성 설정 (기능 설계 8.1, docs/05-direction-v2.md).
 * 자주 바뀔 만한 것은 코드를 고치지 않고 이 파일에서 바꿉니다.
 */
import type { DeadlineConfig } from '../tools/deadline';

export type TabKey = 'home' | 'compare' | 'calculator' | 'rights';

export type LevelTone = 'danger' | 'warning' | 'info';

export const appConfig = {
  /** 하단 탭 순서 */
  tabs: ['home', 'compare', 'calculator', 'rights'] as TabKey[],

  /** 처벌 법령 배지 색: 형사 = 빨강(경고), 과태료 = 노랑(주의), 안내 = 파랑 */
  lawBadgeTones: {
    criminal: 'danger',
    fine: 'warning',
    info: 'info',
  } as Record<'criminal' | 'fine' | 'info', LevelTone>,

  /** 기한 계산기 기준 시간 (계산 규칙은 src/tools/deadline.ts) */
  deadlines: {
    approvalHours: 48,
    childSeparationHours: 72,
    childExtensionMaxHours: 48,
  } as DeadlineConfig,

  /** 서류 보기 글자 크기 (A- / A+) */
  formFontSizes: [13, 14, 15, 16, 18, 20, 22],
  formFontSizeDefault: 15,

  /** 최근 본 항목 최대 저장 개수 (화면에서는 아직 쓰지 않음) */
  recentsMax: 20,

  remote: {
    /**
     * 콘텐츠 원격 저장소 주소. 1차 배포는 완전 오프라인이라 비워 둡니다 (기획서 보안 대책 ③).
     * 비어 있으면 앱은 어떤 통신도 하지 않습니다.
     */
    baseUrl: '',
  },
};

export type AppConfig = typeof appConfig;
