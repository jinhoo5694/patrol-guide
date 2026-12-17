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

/** 지금 앱을 열어도 되는지 */
export type ActivationStatus = {
  /** "ACTIVE" | "NOT_ACTIVATED" | "EXPIRED" | "CLOCK_BACK" (UsagePolicy.kt의 UsageState) */
  state: string;
  /** 만료일까지 남은 날 수. 만료일 당일은 0 */
  daysLeft: number;
};

/** 갤러리에 저장한 이미지 */
export type SavedImage = {
  displayName: string;
  uri: string;
};

/** 콘텐츠 묶음에서 메모리로 푼 그림. uri는 그림을 담은 data: 주소입니다. */
export type ContentImage = {
  uri: string;
  width: number;
  height: number;
};

/**
 * 활성화 네이티브 모듈 (android/.../activation/PatrolActivationModule.kt).
 * 실패하면 오류의 code로 이유를 알립니다.
 *   - ActivationException.Reason 이름. 예: "INVALID_INPUT", "WRONG_DEVICE"
 *   - 잠긴 상태 이름. 예: "EXPIRED"
 *   - "NO_QR", "CAMERA_DENIED", "CAMERA_FAILED", "FAILED"
 */
export interface Spec extends TurboModule {
  getInfo(): Promise<ActivationInfo>;
  getStatus(): Promise<ActivationStatus>;
  saveRequestImage(dept: string, name: string): Promise<SavedImage>;
  getRequestText(dept: string, name: string): Promise<string>;
  copyText(text: string): Promise<void>;
  /** 사진을 골라 활성화합니다. 고르지 않고 닫으면 false */
  activateFromGallery(): Promise<boolean>;
  /** 카메라로 읽어 활성화합니다. 읽지 않고 닫으면 false */
  activateFromCamera(): Promise<boolean>;
  activateWithCode(code: string): Promise<void>;
  /** 콘텐츠 묶음 안의 글 파일. 활성화 상태에서만 읽힙니다. */
  readText(name: string): Promise<string>;
  /** 콘텐츠 묶음 안의 그림. 활성화 상태에서만 읽힙니다. */
  readImage(name: string): Promise<ContentImage>;
}

export default TurboModuleRegistry.get<Spec>('PatrolActivation');
