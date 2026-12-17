/// <reference types="node" />
/**
 * [개발 도구] 신청 코드에 대한 활성화 키를 만듭니다. 관리자 앱(4단계)이 나오기 전까지 대신 씁니다.
 * 형식은 docs/07-activation.md 4장, 앱 쪽 구현은 android/.../activation/ActivationCore.kt 입니다.
 * 실제 발급은 관리자 앱이 ActivationCore.kt 의 issueApproval 로 합니다.
 */
import {
  createCipheriv,
  createECDH,
  createHash,
  hkdfSync,
  randomBytes,
} from 'node:crypto';
import { crc32, deflateSync } from 'node:zlib';
import qrcode from 'qrcode-generator';
import type { Quarter, QuarterKeys } from './lib';

const TYPE_REQUEST = 1;
const TYPE_APPROVAL = 2;
const VERSION = 1;
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export interface DeviceRequest {
  quarter: Quarter;
  devicePublic: Buffer;
  dept: string;
  name: string;
}

const sha256 = (data: Buffer) => createHash('sha256').update(data).digest();
const withCheck = (body: Buffer) =>
  Buffer.concat([body, sha256(body).subarray(0, 4)]);

/** "A3F9-82C1" */
export function deviceNumber(devicePublic: Buffer): string {
  const hex = sha256(devicePublic).subarray(0, 4).toString('hex').toUpperCase();
  return `${hex.slice(0, 4)}-${hex.slice(4)}`;
}

/** 바이트를 5자씩 끊은 문자 코드로 */
export function toText(bytes: Buffer): string {
  let bits = '';
  for (const b of bytes) {
    bits += b.toString(2).padStart(8, '0');
  }
  const chars = (bits.match(/.{1,5}/g) ?? []).map(
    x => ALPHABET[parseInt(x.padEnd(5, '0'), 2)],
  );
  return (chars.join('').match(/.{1,5}/g) ?? []).join('-');
}

export function fromText(text: string): Buffer {
  let bits = '';
  for (const c of text.toUpperCase().replace(/[\s-]/g, '')) {
    const v = ALPHABET.indexOf(c);
    if (v < 0) {
      throw new Error(`코드에 쓸 수 없는 글자가 있습니다: "${c}"`);
    }
    bits += v.toString(2).padStart(5, '0');
  }
  return Buffer.from(
    (bits.match(/.{8}/g) ?? []).map(x => parseInt(x, 2)),
  );
}

/** 앱의 "신청 코드 복사"로 얻은 문자 코드를 읽습니다. */
export function readRequest(text: string): DeviceRequest {
  const bytes = fromText(text);
  if (bytes.length < 8 || bytes.toString('latin1', 0, 2) !== 'PG') {
    throw new Error('신청 코드가 아닙니다.');
  }
  if (bytes[2] !== TYPE_REQUEST || bytes[3] !== VERSION) {
    throw new Error('신청 코드가 아니거나 모르는 버전입니다.');
  }
  const body = bytes.subarray(0, -4);
  if (!withCheck(body).equals(bytes)) {
    throw new Error('신청 코드가 손상되었습니다.');
  }
  const deptEnd = 40 + body[39];
  return {
    quarter: { year: 2000 + body[4], q: body[5] },
    devicePublic: Buffer.from(body.subarray(6, 39)),
    dept: body.toString('utf8', 40, deptEnd),
    name: body.toString('utf8', deptEnd + 1, deptEnd + 1 + body[deptEnd]),
  };
}

/** 관리자 키로 그 기기의 활성화 키(74바이트)를 만듭니다. */
export function issueApproval(keys: QuarterKeys, devicePublic: Buffer): Buffer {
  const quarter = Buffer.from([keys.quarter.year - 2000, keys.quarter.q]);
  const ecdh = createECDH('prime256v1');
  ecdh.setPrivateKey(keys.adminPrivate);
  const key = Buffer.from(
    hkdfSync(
      'sha256',
      ecdh.computeSecret(devicePublic),
      'patrol-guide.activation.v1',
      Buffer.concat([keys.adminPublic, devicePublic, quarter]),
      32,
    ),
  );
  const head = Buffer.concat([
    Buffer.from('PG', 'latin1'),
    Buffer.from([TYPE_APPROVAL, VERSION]),
    quarter,
    sha256(devicePublic).subarray(0, 4),
  ]);
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  cipher.setAAD(head);
  return withCheck(
    Buffer.concat([
      head,
      nonce,
      cipher.update(keys.contentKey),
      cipher.final(),
      cipher.getAuthTag(),
    ]),
  );
}

/** 바이트를 담은 QR을 PNG로. 앱이 만드는 QR과 같은 바이트 모드, 오류 보정 M입니다. */
export function qrPng(payload: Buffer, scale = 12): Buffer {
  const qr = qrcode(0, 'M');
  qr.addData(payload.toString('latin1'), 'Byte');
  qr.make();
  const margin = 4;
  const side = (qr.getModuleCount() + margin * 2) * scale;
  // 흑백 8비트. 줄마다 맨 앞 1바이트는 필터 종류(0: 없음)입니다.
  const raw = Buffer.alloc((side + 1) * side, 255);
  for (let y = 0; y < side; y++) {
    raw[y * (side + 1)] = 0;
    for (let x = 0; x < side; x++) {
      const col = Math.floor(x / scale) - margin;
      const row = Math.floor(y / scale) - margin;
      const inside =
        Math.min(col, row) >= 0 && Math.max(col, row) < qr.getModuleCount();
      if (inside && qr.isDark(row, col)) {
        raw[y * (side + 1) + 1 + x] = 0;
      }
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(side, 0);
  header.writeUInt32BE(side, 4);
  header[8] = 8; // 비트 깊이. 나머지 0은 흑백, 기본 압축, 기본 필터, 순차 저장
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function pngChunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}
