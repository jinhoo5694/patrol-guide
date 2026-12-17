/// <reference types="node" />
/** 개발용 발급 도구 테스트. npm run test:scripts 로 함께 돕니다. */
import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, createHash, hkdfSync } from 'node:crypto';
import { test } from 'node:test';
import { deviceNumber, fromText, issueApproval, qrPng, readRequest, toText } from './dev-approval';
import { generateQuarterKeys } from './lib';

const keys = generateQuarterKeys({ year: 2026, q: 4 });

function newDevice() {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  return { ecdh, pub: ecdh.getPublicKey(null, 'compressed') };
}

test('문자 코드는 되돌릴 수 있고 소문자와 줄바꿈을 받아 준다', () => {
  const bytes = Buffer.from(Array.from({ length: 74 }, (_, i) => i * 3));
  const text = toText(bytes);
  assert.deepEqual(fromText(text), bytes);
  assert.deepEqual(fromText(text.toLowerCase().replace(/-/g, '\n')), bytes);
  assert.throws(() => fromText('한글'));
});

test('신청 코드에서 소속, 계급·성명, 기기 공개키를 읽는다', () => {
  const { pub } = newDevice();
  const dept = Buffer.from('경안지구대 순찰5팀');
  const name = Buffer.from('경위 홍길동');
  const body = Buffer.concat([
    Buffer.from([0x50, 0x47, 1, 1, 26, 4]),
    pub,
    Buffer.from([dept.length]),
    dept,
    Buffer.from([name.length]),
    name,
  ]);
  const check = createHash('sha256').update(body).digest().subarray(0, 4);
  const request = readRequest(toText(Buffer.concat([body, check])));
  assert.deepEqual(request.quarter, { year: 2026, q: 4 });
  assert.deepEqual(request.devicePublic, pub);
  assert.equal(request.dept, '경안지구대 순찰5팀');
  assert.equal(request.name, '경위 홍길동');
  assert.throws(() => readRequest(toText(Buffer.concat([body, Buffer.alloc(4)]))));
});

test('발급한 활성화 키는 그 기기의 개인키로 열린다', () => {
  const { ecdh, pub } = newDevice();
  const approval = issueApproval(keys, pub);
  assert.equal(approval.length, 74);
  assert.equal(approval.toString('hex', 6, 10).toUpperCase(), deviceNumber(pub).replace('-', ''));
  const info = Buffer.concat([keys.adminPublic, pub, Buffer.from([26, 4])]);
  const key = hkdfSync('sha256', ecdh.computeSecret(keys.adminPublic), 'patrol-guide.activation.v1', info, 32);
  const open = createDecipheriv('aes-256-gcm', Buffer.from(key), approval.subarray(10, 22));
  open.setAAD(approval.subarray(0, 10));
  open.setAuthTag(approval.subarray(54, 70));
  assert.deepEqual(Buffer.concat([open.update(approval.subarray(22, 54)), open.final()]), keys.contentKey);
});

test('QR은 PNG로 만들어진다', () => {
  const png = qrPng(issueApproval(keys, newDevice().pub));
  assert.equal(png.toString('latin1', 1, 4), 'PNG');
});
