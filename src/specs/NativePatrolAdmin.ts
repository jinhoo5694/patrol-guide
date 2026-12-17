import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

/** 사용할 수 있는 분기 키 하나 */
export type QuarterKey = {
  /** "2026Q4" */
  quarter: string;
  /** "2026년 4분기" */
  quarterLabel: string;
  /** 만료일 "2026-12-31" (이날 24시, 한국 시간) */
  lastDay: string;
  /** 만료일까지 남은 날 수. 만료일 당일은 0 */
  daysLeft: number;
};

export type AdminState = {
  /** "NEW" 비밀번호를 만들기 전 | "LOCKED" | "OPEN" */
  phase: string;
  /** 키 파일을 한 번이라도 불러왔는지. 끝난 분기의 것도 셉니다. */
  hasKey: boolean;
  /** 아직 끝나지 않은 분기의 키. 이른 분기부터 */
  keys: Array<QuarterKey>;
  /** 마지막 분기의 재발급 대상 수 */
  reissueCount: number;
  /** 백업 폴더 이름. 지정하지 않았으면 빈 글자 */
  backupFolder: string;
  /** 마지막으로 백업한 시각 "2026-12-17 14:20". 없으면 빈 글자 */
  backupAt: string;
  backupFailed: boolean;
};

/** 고른 파일 */
export type PickedFile = {
  name: string;
  needsPassword: boolean;
};

/** 활성화 키를 발급할 상대 */
export type IssueTarget = {
  /** 기기 공개키 (16진수) */
  devicePublic: string;
  deviceNumber: string;
  quarter: string;
  quarterLabel: string;
  dept: string;
  name: string;
  /** 같은 기기에 마지막으로 발급한 시각. 없으면 빈 글자 */
  lastIssuedAt: string;
  lastIssuedName: string;
  lastIssuedQuarterLabel: string;
};

export type IssuedKey = {
  /** 갤러리에 저장한 활성화 키 QR 이미지 */
  imageUri: string;
  imageName: string;
  /** 활성화 키 코드 (예비 수단) */
  code: string;
  name: string;
  deviceNumber: string;
  backupFailed: boolean;
};

export type LedgerItem = {
  id: string;
  number: number;
  /** "2026-12-17 14:20" */
  issuedAt: string;
  quarter: string;
  quarterLabel: string;
  dept: string;
  name: string;
  deviceNumber: string;
  devicePublic: string;
  /** "발급" | "재발급" | "제외" */
  status: string;
};

export type ExportedFile = {
  displayName: string;
  uri: string;
  type: string;
};

export type RestoreResult = {
  added: number;
  updated: number;
  total: number;
};

/**
 * 관리자 앱 네이티브 모듈 (android/app/src/admin/.../PatrolAdminModule.kt).
 * 일반용 앱에는 구현이 없습니다.
 * 파일, 사진, 카메라, 폴더 화면을 그냥 닫으면 null을 돌려줍니다.
 * 실패하면 오류의 code로 이유를, message로 문구에 넣을 값(분기 이름)을 알립니다.
 */
export interface Spec extends TurboModule {
  getState(): Promise<AdminState>;
  createPassword(password: string): Promise<AdminState>;
  unlock(password: string): Promise<AdminState>;
  lock(): Promise<AdminState>;
  /** 백업 파일도 새 비밀번호로 다시 씁니다. 실패했으면 backupFailed로 알립니다. */
  changePassword(current: string, next: string): Promise<AdminState>;

  pickKeyFile(): Promise<PickedFile | null>;
  openKeyFile(password: string): Promise<QuarterKey>;

  readRequestFromGallery(): Promise<IssueTarget | null>;
  readRequestFromCamera(): Promise<IssueTarget | null>;
  readRequestFromCode(code: string): Promise<IssueTarget>;

  issue(
    devicePublic: string,
    quarter: string,
    dept: string,
    name: string,
  ): Promise<IssuedKey>;
  getReissueTargets(): Promise<Array<IssueTarget>>;
  exclude(
    devicePublic: string,
    quarter: string,
    dept: string,
    name: string,
  ): Promise<void>;

  getLedger(): Promise<Array<LedgerItem>>;
  updateEntry(id: string, dept: string, name: string): Promise<void>;
  /** format: "csv" | "xlsx" | "pdf", quarter: 비우면 전체 */
  exportLedger(format: string, quarter: string): Promise<ExportedFile>;

  pickBackupFolder(): Promise<AdminState | null>;
  pickBackupFile(): Promise<PickedFile | null>;
  restoreBackup(password: string): Promise<RestoreResult>;

  shareFile(uri: string, type: string): Promise<void>;
  copyText(text: string): Promise<void>;
}

export default TurboModuleRegistry.get<Spec>('PatrolAdmin');
