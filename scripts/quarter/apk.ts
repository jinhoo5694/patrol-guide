/// <reference types="node" />
/**
 * 만든 APK의 내용 검사. release.ts 가 씁니다.
 *
 * APK는 zip 파일입니다. 안의 파일을 모두 풀어, 들어가면 안 되는 것이 있는지 봅니다.
 */
import { inflateRawSync } from 'node:zlib';

export interface ApkEntry {
  name: string;
  data: Buffer;
}

/** zip의 목차(central directory)를 읽어 파일을 모두 풉니다. */
export function readZip(zip: Buffer): ApkEntry[] {
  const end = zip.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
  if (end < 0) {
    throw new Error('APK 파일이 아니거나 손상되었습니다.');
  }
  const count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  const entries: ApkEntry[] = [];
  for (let n = 0; n < count; n++) {
    if (zip.readUInt32LE(at) !== 0x02014b50) {
      throw new Error('APK 파일의 목차가 손상되었습니다.');
    }
    const method = zip.readUInt16LE(at + 10);
    const size = zip.readUInt32LE(at + 20);
    const nameLength = zip.readUInt16LE(at + 28);
    const local = zip.readUInt32LE(at + 42);
    const name = zip.toString('utf8', at + 46, at + 46 + nameLength);
    const start =
      local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const raw = zip.subarray(start, start + size);
    if (method !== 0 && method !== 8) {
      throw new Error(`APK 안의 ${name} 은 읽을 수 없는 압축 방식입니다.`);
    }
    entries.push({ name, data: method === 8 ? inflateRawSync(raw) : raw });
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return entries;
}

/** content.json 안의 문장 가운데 검사에 쓸 긴 한글 문장을 모읍니다. */
export function contentSentences(contentJson: string): string[] {
  const found = new Set<string>();
  const walk = (value: unknown) => {
    if (typeof value === 'string') {
      for (const line of value.split('\n')) {
        const text = line.trim();
        if (text.length >= 20 && /[가-힣]/.test(text)) {
          found.add(text);
        }
      }
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach(walk);
    }
  };
  walk(JSON.parse(contentJson));
  return [...found];
}

export interface ApkRules {
  edition: 'user' | 'admin';
  /** 평문으로 들어 있으면 안 되는 매뉴얼 문장 */
  sentences: string[];
  /** 들어 있으면 안 되는 비밀 값 (관리자 개인키, 콘텐츠 열쇠) */
  secrets: Buffer[];
  /** 일반용 앱에 그대로 들어 있어야 하는 파일 (dist/secure) */
  secureFiles: ApkEntry[];
}

/** 문제를 모두 찾아 한 줄씩 돌려줍니다. 문제가 없으면 빈 배열입니다. */
export function findApkProblems(entries: ApkEntry[], rules: ApkRules): string[] {
  const problems: string[] = [];
  if (rules.sentences.length === 0) {
    problems.push('검사에 쓸 매뉴얼 문장을 찾지 못했습니다.');
  }
  // Hermes 번들은 한글을 UTF-16으로 담으므로 두 방식 모두 찾습니다.
  const sentences = rules.sentences.map(text => ({
    text,
    forms: [Buffer.from(text, 'utf8'), Buffer.from(text, 'utf16le')],
  }));
  const secrets = rules.secrets.flatMap(s => [
    s,
    Buffer.from(s.toString('hex')),
    Buffer.from(s.toString('hex').toUpperCase()),
    Buffer.from(s.toString('base64')),
  ]);
  for (const { name, data } of entries) {
    const leaked = sentences.find(s => s.forms.some(f => data.includes(f)));
    if (leaked) {
      problems.push(`${name} 에 매뉴얼 내용이 평문으로 있습니다: "${leaked.text.slice(0, 30)}"`);
    }
    if (/(^|\/)(content|manifest)\.json$/.test(name)) {
      problems.push(`${name}: 암호화하지 않은 콘텐츠 파일입니다.`);
    }
    // 출시용 빌드는 그림 파일의 이름을 줄이므로, 원래 이름이 남는 리소스 목록도 봅니다.
    const listed = name === 'resources.arsc' ? data.toString('latin1').replace(/\0/g, '') : name;
    const image = /(dist_content|content_assets)_\w{1,60}/.exec(listed);
    if (image) {
      problems.push(`${name}: 암호화하지 않은 콘텐츠 그림이 있습니다 (${image[0]}).`);
    }
    if (data.toString('latin1', 0, 4) === 'PGAK' || name.endsWith('.pgak')) {
      problems.push(`${name}: 관리자 키 파일입니다.`);
    }
    if (secrets.some(s => data.includes(s))) {
      problems.push(`${name} 에 관리자 키 값이 있습니다.`);
    }
    if (rules.edition === 'admin' && (name.startsWith('assets/secure/') || data.toString('latin1', 0, 4) === 'PGCP')) {
      problems.push(`${name}: 관리자 앱에 콘텐츠 묶음이 들어 있습니다.`);
    }
  }
  if (rules.edition === 'user') {
    for (const f of rules.secureFiles) {
      const packed = entries.find(e => e.name === `assets/secure/${f.name}`);
      if (!packed?.data.equals(f.data)) {
        problems.push(`assets/secure/${f.name} 이 없거나 방금 만든 것과 다릅니다.`);
      }
    }
  }
  return problems;
}
