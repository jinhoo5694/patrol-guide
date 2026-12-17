/// <reference types="node" />
/**
 * 분기 빌드에 쓰는 암호 기능. 설계는 docs/07-activation.md 4장, 7장.
 *
 * 여기서 만든 파일은 앱의 Kotlin 코드가 읽습니다. 형식을 바꾸면 두 곳을 함께 고쳐야 합니다.
 *   - 관리자 키 파일 (PGAK): android/.../activation/ActivationCore.kt 의 openAdminKey
 *   - 콘텐츠 묶음 (PGCP):   android/.../activation/ContentPack.kt
 */
import {
  createCipheriv,
  createDecipheriv,
  createECDH,
  pbkdf2Sync,
  randomBytes,
} from 'node:crypto';

export const FORMAT_VERSION = 1;
export const ADMIN_KDF_ITERATIONS = 210_000;

const ADMIN_MAGIC = Buffer.from('PGAK', 'ascii');
const PACK_MAGIC = Buffer.from('PGCP', 'ascii');
const NONCE_LENGTH = 12;
const TAG_LENGTH = 16;
const SALT_LENGTH = 16;

// ───────────────────────── 분기 ─────────────────────────

export interface Quarter {
  year: number;
  q: number;
}

/** "2027Q1" 형식을 읽습니다. */
export function parseQuarter(text: string): Quarter {
  const m = /^(\d{4})[Qq]([1-4])$/.exec(text.trim());
  if (!m) {
    throw new Error(`분기는 2027Q1 처럼 적어 주세요. 받은 값: "${text}"`);
  }
  const year = Number(m[1]);
  if (year < 2000 || year > 2255) {
    throw new Error(`연도는 2000~2255 사이여야 합니다. 받은 값: ${year}`);
  }
  return { year, q: Number(m[2]) };
}

export function formatQuarter(quarter: Quarter): string {
  return `${quarter.year}Q${quarter.q}`;
}

/** 분기의 마지막 날 (YYYY-MM-DD). 이날 24시(한국 시간)에 만료됩니다. */
export function lastDayOfQuarter(quarter: Quarter): string {
  const month = quarter.q * 3;
  const day = new Date(Date.UTC(quarter.year, month, 0)).getUTCDate();
  return `${quarter.year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * 배포용 APK의 versionCode. 2027Q1이면 20271.
 * 분기마다 커지므로 덮어 설치가 되고, 같은 분기를 다시 빌드해도 값이 같아 그대로 덮어 설치됩니다.
 */
export function versionCodeOf(quarter: Quarter): number {
  return quarter.year * 10 + quarter.q;
}

function quarterBytes(quarter: Quarter): Buffer {
  return Buffer.from([quarter.year - 2000, quarter.q]);
}

function quarterFrom(b0: number, b1: number): Quarter {
  if (b1 < 1 || b1 > 4) {
    throw new Error('파일이 손상되었습니다 (분기 값).');
  }
  return { year: 2000 + b0, q: b1 };
}

// ───────────────────────── 분기 키 ─────────────────────────

export interface QuarterKeys {
  quarter: Quarter;
  /** 관리자 개인키 스칼라 32바이트. 관리자 키 파일에만 들어갑니다. */
  adminPrivate: Buffer;
  /** 관리자 공개키, 압축 형식 33바이트. 일반용 apk에 들어갑니다. */
  adminPublic: Buffer;
  /** 콘텐츠 열쇠 32바이트 (AES-256). 관리자 키 파일에만 들어갑니다. */
  contentKey: Buffer;
}

/** 한 분기에 쓸 키를 새로 만듭니다. */
export function generateQuarterKeys(quarter: Quarter): QuarterKeys {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  const priv = ecdh.getPrivateKey();
  const adminPrivate = Buffer.alloc(32);
  priv.copy(adminPrivate, 32 - priv.length);
  return {
    quarter,
    adminPrivate,
    adminPublic: ecdh.getPublicKey(null, 'compressed'),
    contentKey: randomBytes(32),
  };
}

// ───────────────────────── 관리자 키 파일 (PGAK) ─────────────────────────

/** 분기 키를 비밀번호로 잠가 관리자 키 파일 내용으로 만듭니다. */
export function sealAdminKey(
  keys: QuarterKeys,
  password: string,
  iterations: number = ADMIN_KDF_ITERATIONS,
): Buffer {
  if (!password) {
    throw new Error('비밀번호가 비어 있습니다.');
  }
  if (
    keys.adminPrivate.length !== 32 ||
    keys.adminPublic.length !== 33 ||
    keys.contentKey.length !== 32
  ) {
    throw new Error('분기 키의 길이가 맞지 않습니다.');
  }
  const salt = randomBytes(SALT_LENGTH);
  const iter = Buffer.alloc(4);
  iter.writeUInt32BE(iterations);
  const head = Buffer.concat([
    ADMIN_MAGIC,
    Buffer.from([FORMAT_VERSION]),
    quarterBytes(keys.quarter),
    salt,
    iter,
  ]);
  const key = pbkdf2Sync(Buffer.from(password, 'utf8'), salt, iterations, 32, 'sha256');
  const nonce = randomBytes(NONCE_LENGTH);
  const sealed = gcmSeal(
    key,
    nonce,
    head,
    Buffer.concat([keys.adminPrivate, keys.adminPublic, keys.contentKey]),
  );
  return Buffer.concat([head, nonce, sealed]);
}

/** 관리자 키 파일을 엽니다. 비밀번호가 틀리면 오류가 납니다. */
export function openAdminKey(file: Buffer, password: string): QuarterKeys {
  const headLength = ADMIN_MAGIC.length + 1 + 2 + SALT_LENGTH + 4;
  const plainLength = 32 + 33 + 32;
  if (file.length < 5 || !file.subarray(0, 4).equals(ADMIN_MAGIC)) {
    throw new Error('관리자 키 파일이 아닙니다.');
  }
  if (file[4] !== FORMAT_VERSION) {
    throw new Error('이 스크립트가 모르는 버전의 관리자 키 파일입니다.');
  }
  if (file.length !== headLength + NONCE_LENGTH + plainLength + TAG_LENGTH) {
    throw new Error('관리자 키 파일이 손상되었습니다 (길이).');
  }
  const quarter = quarterFrom(file[5], file[6]);
  const salt = file.subarray(7, 7 + SALT_LENGTH);
  const iterations = file.readUInt32BE(7 + SALT_LENGTH);
  if (iterations < 1 || iterations > 10_000_000) {
    throw new Error('관리자 키 파일이 손상되었습니다 (반복 횟수).');
  }
  const head = file.subarray(0, headLength);
  const nonce = file.subarray(headLength, headLength + NONCE_LENGTH);
  const key = pbkdf2Sync(Buffer.from(password, 'utf8'), salt, iterations, 32, 'sha256');
  let plain: Buffer;
  try {
    plain = gcmOpen(key, nonce, head, file.subarray(headLength + NONCE_LENGTH));
  } catch {
    throw new Error('비밀번호가 틀렸습니다.');
  }
  return {
    quarter,
    adminPrivate: Buffer.from(plain.subarray(0, 32)),
    adminPublic: Buffer.from(plain.subarray(32, 65)),
    contentKey: Buffer.from(plain.subarray(65, 97)),
  };
}

// ───────────────────────── 콘텐츠 묶음 (PGCP) ─────────────────────────
//
//   "PGCP" | 버전 1 | 분기 2 | 목차 난수 12 | 목차 길이 4 | 잠근 목차 | 잠근 파일들...
//
//   목차(잠그기 전): 파일 수 4, 그리고 파일마다
//     이름 길이 2 | 이름(UTF-8) | 위치 4 | 길이 4 | 난수 12
//   위치는 "잠근 파일들"의 시작에서 잰 값, 길이는 인증값 16바이트를 포함한 값입니다.
//   파일마다 따로 잠그므로 앱은 필요한 그림만 풀 수 있습니다.

export interface PackFile {
  /** 묶음 안의 이름. 예: "content.json", "assets/forms/warning/stalking.png" */
  name: string;
  data: Buffer;
}

function packHead(quarter: Quarter): Buffer {
  return Buffer.concat([PACK_MAGIC, Buffer.from([FORMAT_VERSION]), quarterBytes(quarter)]);
}

function fileAad(head: Buffer, name: string): Buffer {
  return Buffer.concat([head, Buffer.from('file:' + name, 'utf8')]);
}

function indexAad(head: Buffer): Buffer {
  return Buffer.concat([head, Buffer.from('index', 'utf8')]);
}

/** 파일들을 콘텐츠 열쇠로 잠가 한 묶음으로 만듭니다. */
export function buildPack(quarter: Quarter, contentKey: Buffer, files: PackFile[]): Buffer {
  if (contentKey.length !== 32) {
    throw new Error('콘텐츠 열쇠의 길이가 맞지 않습니다.');
  }
  const names = new Set<string>();
  for (const f of files) {
    if (!f.name || f.name.startsWith('/') || f.name.includes('\\') || f.name.includes('..')) {
      throw new Error(`묶음에 넣을 수 없는 파일 이름입니다: "${f.name}"`);
    }
    if (names.has(f.name)) {
      throw new Error(`같은 이름의 파일이 두 번 들어왔습니다: "${f.name}"`);
    }
    names.add(f.name);
  }
  const head = packHead(quarter);
  const sorted = [...files].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const sealedFiles: Buffer[] = [];
  const entries: Buffer[] = [];
  let offset = 0;
  for (const f of sorted) {
    const nonce = randomBytes(NONCE_LENGTH);
    const sealed = gcmSeal(contentKey, nonce, fileAad(head, f.name), f.data);
    const name = Buffer.from(f.name, 'utf8');
    if (name.length > 0xffff) {
      throw new Error(`파일 이름이 너무 깁니다: "${f.name}"`);
    }
    const fixed = Buffer.alloc(2 + name.length + 8);
    fixed.writeUInt16BE(name.length, 0);
    name.copy(fixed, 2);
    fixed.writeUInt32BE(offset, 2 + name.length);
    fixed.writeUInt32BE(sealed.length, 2 + name.length + 4);
    entries.push(fixed, nonce);
    sealedFiles.push(sealed);
    offset += sealed.length;
  }
  const count = Buffer.alloc(4);
  count.writeUInt32BE(sorted.length);
  const indexNonce = randomBytes(NONCE_LENGTH);
  const sealedIndex = gcmSeal(contentKey, indexNonce, indexAad(head), Buffer.concat([count, ...entries]));
  const indexLength = Buffer.alloc(4);
  indexLength.writeUInt32BE(sealedIndex.length);
  return Buffer.concat([head, indexNonce, indexLength, sealedIndex, ...sealedFiles]);
}

/** 묶음을 풀어 파일들을 돌려줍니다. 열쇠가 틀리면 오류가 납니다. 검증과 테스트에 씁니다. */
export function readPack(pack: Buffer, contentKey: Buffer): { quarter: Quarter; files: PackFile[] } {
  if (pack.length < 7 + NONCE_LENGTH + 4 || !pack.subarray(0, 4).equals(PACK_MAGIC)) {
    throw new Error('콘텐츠 묶음이 아닙니다.');
  }
  if (pack[4] !== FORMAT_VERSION) {
    throw new Error('이 스크립트가 모르는 버전의 콘텐츠 묶음입니다.');
  }
  const quarter = quarterFrom(pack[5], pack[6]);
  const head = pack.subarray(0, 7);
  const indexNonce = pack.subarray(7, 7 + NONCE_LENGTH);
  const indexLength = pack.readUInt32BE(7 + NONCE_LENGTH);
  const indexStart = 7 + NONCE_LENGTH + 4;
  const dataStart = indexStart + indexLength;
  if (dataStart > pack.length) {
    throw new Error('콘텐츠 묶음이 손상되었습니다 (목차 길이).');
  }
  let index: Buffer;
  try {
    index = gcmOpen(contentKey, indexNonce, indexAad(head), pack.subarray(indexStart, dataStart));
  } catch {
    throw new Error('콘텐츠 열쇠가 맞지 않거나 묶음이 손상되었습니다.');
  }
  const count = index.readUInt32BE(0);
  const files: PackFile[] = [];
  let i = 4;
  for (let n = 0; n < count; n++) {
    const nameLength = index.readUInt16BE(i);
    i += 2;
    const name = index.subarray(i, i + nameLength).toString('utf8');
    i += nameLength;
    const offset = index.readUInt32BE(i);
    const length = index.readUInt32BE(i + 4);
    i += 8;
    const nonce = index.subarray(i, i + NONCE_LENGTH);
    i += NONCE_LENGTH;
    const sealed = pack.subarray(dataStart + offset, dataStart + offset + length);
    files.push({ name, data: gcmOpen(contentKey, nonce, fileAad(head, name), sealed) });
  }
  return { quarter, files };
}

// ───────────────────────── 공통 ─────────────────────────

function gcmSeal(key: Buffer, nonce: Buffer, aad: Buffer, plain: Buffer): Buffer {
  const c = createCipheriv('aes-256-gcm', key, nonce);
  c.setAAD(aad);
  return Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]);
}

function gcmOpen(key: Buffer, nonce: Buffer, aad: Buffer, sealed: Buffer): Buffer {
  if (sealed.length < TAG_LENGTH) {
    throw new Error('too short');
  }
  const d = createDecipheriv('aes-256-gcm', key, nonce);
  d.setAAD(aad);
  d.setAuthTag(sealed.subarray(sealed.length - TAG_LENGTH));
  return Buffer.concat([d.update(sealed.subarray(0, sealed.length - TAG_LENGTH)), d.final()]);
}
