/// <reference types="node" />
/**
 * Kotlin 테스트가 읽을 시험용 파일을 만듭니다. 형식(PGAK, PGCP)을 바꿨을 때만 다시 실행합니다.
 *
 *   npx tsx scripts/quarter/make-fixtures.ts
 *
 * 스크립트(TypeScript)가 만든 파일을 앱(Kotlin)이 그대로 읽는지 확인하기 위한 것입니다.
 * 여기 들어가는 키와 내용은 시험용 가짜 값입니다.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { buildPack, generateQuarterKeys, sealAdminKey } from './lib';

const OUT = path.resolve(
  __dirname, '..', '..', 'android', 'app', 'src', 'test', 'resources', 'activation',
);
const PASSWORD = '시험용 비밀번호 2027';
const quarter = { year: 2027, q: 1 };

const keys = generateQuarterKeys(quarter);
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);
const big = Buffer.alloc(200_000);
for (let i = 0; i < big.length; i++) {
  big[i] = (i * 31 + 7) & 0xff;
}
const files = [
  { name: 'content.json', data: Buffer.from('{"title":"관계성범죄 현장 매뉴얼","schemaVersion":3}\n', 'utf8') },
  { name: 'manifest.json', data: Buffer.from('{"contentVersion":"fixture"}\n', 'utf8') },
  { name: 'assets/forms/warning/stalking.png', data: png },
  { name: 'assets/big.bin', data: big },
  { name: 'empty.bin', data: Buffer.alloc(0) },
];

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'fixture.pack'), buildPack(quarter, keys.contentKey, files));
// 반복 횟수를 낮춰 테스트가 빨리 끝나게 합니다. 실제 키 파일은 기본값(21만 회)을 씁니다.
fs.writeFileSync(path.join(OUT, 'fixture.pgak'), sealAdminKey(keys, PASSWORD, 1000));
fs.writeFileSync(
  path.join(OUT, 'fixture.properties'),
  [
    '# scripts/quarter/make-fixtures.ts 가 만든 시험용 값입니다. 실제 키가 아닙니다.',
    `password=${[...Buffer.from(PASSWORD, 'utf8')].map(b => b.toString(16).padStart(2, '0')).join('')}`,
    `adminPrivate=${keys.adminPrivate.toString('hex')}`,
    `adminPublic=${keys.adminPublic.toString('hex')}`,
    `contentKey=${keys.contentKey.toString('hex')}`,
    `bigSha256=${createHash('sha256').update(big).digest('hex')}`,
    '',
  ].join('\n'),
  'utf8',
);
console.log(`시험용 파일을 만들었습니다: ${OUT}`);
