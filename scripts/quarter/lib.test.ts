/// <reference types="node" />
/**
 * 분기 빌드 암호 기능 테스트.
 *
 *   npm run test:scripts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildPack,
  formatQuarter,
  generateQuarterKeys,
  lastDayOfQuarter,
  openAdminKey,
  parseQuarter,
  readPack,
  sealAdminKey,
  versionCodeOf,
} from './lib';

const quarter = { year: 2027, q: 1 };

test('분기 표기를 읽고 마지막 날을 구한다', () => {
  assert.deepEqual(parseQuarter('2027Q1'), { year: 2027, q: 1 });
  assert.deepEqual(parseQuarter(' 2028q4 '), { year: 2028, q: 4 });
  assert.equal(formatQuarter({ year: 2027, q: 3 }), '2027Q3');
  assert.throws(() => parseQuarter('2027-1'));
  assert.throws(() => parseQuarter('2027Q5'));
  assert.equal(lastDayOfQuarter({ year: 2027, q: 1 }), '2027-03-31');
  assert.equal(lastDayOfQuarter({ year: 2027, q: 2 }), '2027-06-30');
  assert.equal(lastDayOfQuarter({ year: 2027, q: 3 }), '2027-09-30');
  assert.equal(lastDayOfQuarter({ year: 2027, q: 4 }), '2027-12-31');
});

test('versionCode는 분기가 지날수록 커진다', () => {
  assert.equal(versionCodeOf({ year: 2027, q: 1 }), 20271);
  assert.ok(versionCodeOf({ year: 2027, q: 1 }) > versionCodeOf({ year: 2026, q: 4 }));
});

test('분기 키는 매번 새로 만들어지고 길이가 맞다', () => {
  const a = generateQuarterKeys(quarter);
  const b = generateQuarterKeys(quarter);
  assert.equal(a.adminPrivate.length, 32);
  assert.equal(a.adminPublic.length, 33);
  assert.ok(a.adminPublic[0] === 2 || a.adminPublic[0] === 3);
  assert.equal(a.contentKey.length, 32);
  assert.ok(!a.adminPrivate.equals(b.adminPrivate));
  assert.ok(!a.contentKey.equals(b.contentKey));
});

test('관리자 키 파일은 맞는 비밀번호로만 열린다', () => {
  const keys = generateQuarterKeys(quarter);
  const file = sealAdminKey(keys, '비밀번호 1234', 1000);
  const opened = openAdminKey(file, '비밀번호 1234');
  assert.deepEqual(opened.quarter, quarter);
  assert.ok(opened.adminPrivate.equals(keys.adminPrivate));
  assert.ok(opened.adminPublic.equals(keys.adminPublic));
  assert.ok(opened.contentKey.equals(keys.contentKey));
  assert.throws(() => openAdminKey(file, '비밀번호 1235'), /비밀번호/);
  assert.throws(() => openAdminKey(file.subarray(0, file.length - 1), '비밀번호 1234'), /손상/);
  assert.throws(() => openAdminKey(Buffer.from('hello'), 'x'), /관리자 키 파일이 아닙니다/);
  assert.throws(() => sealAdminKey(keys, ''), /비어/);
  // 파일 안에 열쇠가 평문으로 보이면 안 된다.
  assert.equal(file.indexOf(keys.contentKey), -1);
  assert.equal(file.indexOf(keys.adminPrivate), -1);
});

test('콘텐츠 묶음은 맞는 열쇠로만 풀리고 내용이 그대로다', () => {
  const keys = generateQuarterKeys(quarter);
  const files = [
    { name: 'content.json', data: Buffer.from('{"제목":"관계성범죄 현장 매뉴얼"}', 'utf8') },
    { name: 'assets/forms/warning/stalking.png', data: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 3]) },
    { name: 'empty.bin', data: Buffer.alloc(0) },
  ];
  const pack = buildPack(quarter, keys.contentKey, files);
  const opened = readPack(pack, keys.contentKey);
  assert.deepEqual(opened.quarter, quarter);
  assert.deepEqual(opened.files.map(f => f.name), [
    'assets/forms/warning/stalking.png',
    'content.json',
    'empty.bin',
  ]);
  for (const f of files) {
    const got = opened.files.find(x => x.name === f.name);
    assert.ok(got && got.data.equals(f.data));
  }
  // 묶음 안에 내용과 파일 이름이 평문으로 보이면 안 된다.
  assert.equal(pack.indexOf(Buffer.from('관계성범죄', 'utf8')), -1);
  assert.equal(pack.indexOf(Buffer.from('content.json', 'utf8')), -1);
  assert.equal(pack.indexOf(Buffer.from('stalking', 'utf8')), -1);

  const other = generateQuarterKeys(quarter);
  assert.throws(() => readPack(pack, other.contentKey), /열쇠/);
});

test('묶음을 한 바이트만 바꿔도 풀리지 않는다', () => {
  const keys = generateQuarterKeys(quarter);
  const pack = buildPack(quarter, keys.contentKey, [
    { name: 'a.txt', data: Buffer.from('가나다라마바사') },
    { name: 'b.txt', data: Buffer.from('아자차카타파하') },
  ]);
  for (let i = 0; i < pack.length; i++) {
    const copy = Buffer.from(pack);
    copy[i] ^= 1;
    assert.throws(() => readPack(copy, keys.contentKey), Error, `byte ${i}`);
  }
});

test('묶음에 넣을 수 없는 이름을 거부한다', () => {
  const keys = generateQuarterKeys(quarter);
  const d = Buffer.from('x');
  assert.throws(() => buildPack(quarter, keys.contentKey, [{ name: '../a', data: d }]));
  assert.throws(() => buildPack(quarter, keys.contentKey, [{ name: '/a', data: d }]));
  assert.throws(() => buildPack(quarter, keys.contentKey, [{ name: 'a\\b', data: d }]));
  assert.throws(() =>
    buildPack(quarter, keys.contentKey, [
      { name: 'a', data: d },
      { name: 'a', data: d },
    ]),
  );
});
