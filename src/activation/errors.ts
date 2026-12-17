import { ko } from '../strings/ko';

const t = ko.activation.errors;

/** 네이티브 모듈이 알려 준 실패 이유 */
export function errorCode(e: unknown): string | undefined {
  return (e as { code?: string } | null)?.code;
}

/**
 * 활성화에 실패한 이유를 화면 문구로 바꿉니다.
 * @param from QR로 넣었는지, 문자 코드로 넣었는지
 */
export function activationError(e: unknown, from: 'qr' | 'code'): string {
  const code = errorCode(e);
  switch (code) {
    case 'WRONG_TYPE':
      return from === 'qr' ? t.requestQr : t.requestCode;
    case 'WRONG_DEVICE':
      return t.wrongDevice;
    case 'WRONG_QUARTER':
      return t.wrongQuarter;
    case 'UNSUPPORTED_VERSION':
      return t.unsupportedVersion;
    case 'AUTH_FAILED':
      return t.authFailed;
    case 'TRUNCATED':
      return from === 'qr' ? t.damagedQr : t.truncatedCode;
    case 'DAMAGED':
      return from === 'qr' ? t.damagedQr : t.damagedCode;
    case 'NO_QR':
      return t.noQr;
    case 'CAMERA_DENIED':
      return t.cameraDenied;
    case 'CAMERA_FAILED':
      return t.cameraFailed;
    default:
      return t.failed;
  }
}
