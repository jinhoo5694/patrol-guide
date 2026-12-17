/// <reference types="node" />
/** 배포용 APK 검사 테스트. npm run test:scripts */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { crc32, deflateRawSync } from 'node:zlib';
import { contentSentences, findApkProblems, readZip, type ApkEntry, type ApkRules } from './apk';

const SENTENCE = '현장에 도착하면 가장 먼저 피해자와 행위자를 분리합니다.';
const PACK = Buffer.from('PGCP 잠근 묶음');
const INFO = Buffer.from('{"quarter":"2027Q1"}');
const KEY = randomBytes(32);

const userRules: ApkRules = {
  edition: 'user',
  sentences: [SENTENCE],
  secrets: [KEY],
  secureFiles: [
    { name: 'content.pack', data: PACK },
    { name: 'activation.json', data: INFO },
  ],
};
const adminRules: ApkRules = { ...userRules, edition: 'admin' };

const bundle = { name: 'assets/index.android.bundle', data: Buffer.from('화면 문구', 'utf16le') };
const userApk: ApkEntry[] = [
  bundle,
  { name: 'assets/secure/content.pack', data: PACK },
  { name: 'assets/secure/activation.json', data: INFO },
];

/** 시험용 zip. 홀수 번째 파일은 압축합니다. */
function zipOf(entries: ApkEntry[]): Buffer {
  const locals: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  entries.forEach(({ name, data }, i) => {
    const method = i % 2 ? 8 : 0;
    const body = method ? deflateRawSync(data) : data;
    const nameBytes = Buffer.from(name);
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0);
    common.writeUInt16LE(method, 4);
    common.writeUInt32LE(crc32(data), 10);
    common.writeUInt32LE(body.length, 14);
    common.writeUInt32LE(data.length, 18);
    common.writeUInt16LE(nameBytes.length, 22);
    const local = Buffer.concat([Buffer.from('PK\x03\x04'), common, nameBytes, body]);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    central.push(Buffer.from('PK\x01\x02'), Buffer.from([20, 0]), common, tail, nameBytes);
    locals.push(local);
    offset += local.length;
  });
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 0, 'latin1');
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

test('zip 안의 파일을 압축 여부와 관계없이 읽는다', () => {
  assert.deepEqual(
    readZip(zipOf(userApk)).map(e => [e.name, e.data.toString('hex')]),
    userApk.map(e => [e.name, e.data.toString('hex')]),
  );
  assert.throws(() => readZip(Buffer.from('not a zip')), /APK/);
});

test('content.json에서 긴 한글 문장만 고른다', () => {
  const json = JSON.stringify({ a: [{ body: `${SENTENCE}\n짧은 줄` }], id: 'abcdefghijklmnopqrstuvwxyz' });
  assert.deepEqual(contentSentences(json), [SENTENCE]);
});

test('정상 APK는 통과한다', () => {
  assert.deepEqual(findApkProblems(userApk, userRules), []);
  assert.deepEqual(findApkProblems([bundle], adminRules), []);
});

test('평문 콘텐츠와 서류 이미지를 찾는다', () => {
  for (const encoding of ['utf8', 'utf16le'] as const) {
    const leaked = { name: 'assets/index.android.bundle', data: Buffer.from(`앞${SENTENCE}뒤`, encoding) };
    assert.match(findApkProblems([leaked], adminRules).join(), /평문/);
  }
  const imageName = 'dist_content_assets_forms_warning_stalking';
  for (const image of [
    { name: `res/drawable-mdpi-v4/${imageName}.png`, data: Buffer.from('x') },
    { name: 'resources.arsc', data: Buffer.from(imageName) },
    { name: 'resources.arsc', data: Buffer.from(imageName, 'utf16le') },
    { name: 'assets/content.json', data: Buffer.from('{}') },
  ]) {
    assert.match(findApkProblems([...userApk, image], userRules).join(), /암호화하지 않은/);
  }
  // 검사할 문장이 없으면 통과로 보지 않는다.
  assert.equal(findApkProblems(userApk, { ...userRules, sentences: [] }).length, 1);
});

test('관리자 키 파일과 키 값을 찾는다', () => {
  const file = { name: 'assets/key.bin', data: Buffer.from('PGAK...') };
  assert.match(findApkProblems([...userApk, file], userRules).join(), /관리자 키 파일/);
  for (const data of [KEY, Buffer.from(KEY.toString('hex')), Buffer.from(KEY.toString('base64'))]) {
    const problems = findApkProblems([...userApk, { name: 'classes.dex', data }], userRules);
    assert.match(problems.join(), /관리자 키 값/);
  }
});

test('일반용에는 방금 만든 묶음이 있어야 하고 관리자용에는 없어야 한다', () => {
  assert.equal(findApkProblems([bundle], userRules).length, 2);
  const old = userApk.map(e => (e.name.endsWith('.pack') ? { ...e, data: Buffer.from('PGCP 옛날') } : e));
  assert.match(findApkProblems(old, userRules).join(), /다릅니다/);
  assert.match(findApkProblems(userApk, adminRules).join(), /콘텐츠 묶음이 들어/);
});
