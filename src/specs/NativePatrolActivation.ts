import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

/** 이 apk의 분기와 이 휴대폰의 기기 번호 */
export type ActivationInfo = {
  /** "2026Q4" */
  quarter: string;
  /** "2026년 4분기" */
  quarterLabel: string;
  /** 만료일 "2026-12-31" (이날 24시, 한국 시간) */
  lastDay: string;
  /** "A3F9-82C1" */
  deviceNumber: string;
};

/** 갤러리에 저장한 이미지 */
export type SavedImage = {
  displayName: string;
  uri: string;
};

/**
 * 활성화 네이티브 모듈 (android/.../activation/PatrolActivationModule.kt).
 * 실패하면 오류의 code가 ActivationException.Reason 이름입니다. 예: "INVALID_INPUT"
 */
export interface Spec extends TurboModule {
  getInfo(): Promise<ActivationInfo>;
  saveRequestImage(dept: string, name: string): Promise<SavedImage>;
  getRequestText(dept: string, name: string): Promise<string>;
  copyText(text: string): Promise<void>;
  /** 시안 확인용. 디버그 빌드에서만 동작하고 출시용에서는 NOT_AVAILABLE로 실패합니다. */
  debugSaveSampleApprovalImage(): Promise<SavedImage>;
}

export default TurboModuleRegistry.get<Spec>('PatrolActivation');
