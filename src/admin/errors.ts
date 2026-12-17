import { strings } from './strings';

const t = strings.errors;

/**
 * 네이티브 모듈이 알려 준 실패 이유를 화면 문구로 바꿉니다.
 * @param from 신청을 QR로 읽었는지 코드로 읽었는지
 */
export function adminError(e: unknown, from: 'qr' | 'code' = 'qr'): string {
  const { code, message = '' } = (e ?? {}) as {
    code?: string;
    message?: string;
  };
  switch (code) {
    case 'WRONG_TYPE':
      return from === 'qr' ? t.activationQr : t.activationCode;
    case 'REQUEST_EXPIRED':
      return t.requestExpired(message);
    case 'NO_KEY':
      return t.noKey(message);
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
    case 'BAD_PASSWORD':
      return t.badPassword;
    case 'WRONG_CURRENT_PASSWORD':
      return t.wrongCurrentPassword;
    case 'NOT_KEY_FILE':
      return t.notKeyFile;
    case 'KEY_EXPIRED':
      return t.keyExpired(message);
    case 'NOT_BACKUP_FILE':
      return t.notBackupFile;
    case 'INVALID_INPUT':
      return t.invalidInput;
    case 'UNSUPPORTED_VERSION':
      return t.unsupportedVersion;
    default:
      return t.failed;
  }
}
