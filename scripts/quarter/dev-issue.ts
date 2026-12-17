/// <reference types="node" />
/**
 * [개발 도구] 활성화 키 발급. 관리자 앱(4단계)이 나오기 전까지 시험할 때만 씁니다.
 *
 *   npm run quarter:dev-issue -- 2026Q4 "신청 코드"
 *
 * 신청 코드는 앱 잠금 화면의 "QR 기능에 문제가 있으신가요?" > "신청 코드 복사"로 얻습니다.
 * 활성화 키 QR 이미지와 문자 코드를 dist/dev-issue/ 에 만듭니다. 대장에는 남지 않습니다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { deviceNumber, issueApproval, qrPng, readRequest, toText } from './dev-approval';
import { formatQuarter, openAdminKey, parseQuarter } from './lib';
import { getPassword } from './password';

const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(ROOT, 'dist', 'dev-issue');

async function main() {
  const [quarterText, code] = process.argv.slice(2);
  if (!quarterText || !code) {
    throw new Error('분기와 신청 코드를 적어 주세요. 예: npm run quarter:dev-issue -- 2026Q4 "신청 코드"');
  }
  const quarter = formatQuarter(parseQuarter(quarterText));
  const request = readRequest(code);
  if (formatQuarter(request.quarter) !== quarter) {
    throw new Error(`${formatQuarter(request.quarter)} 분기의 신청 코드입니다.`);
  }
  const keyFile = path.join(ROOT, 'secrets', quarter, 'admin-key.pgak');
  if (!fs.existsSync(keyFile)) {
    throw new Error(`secrets/${quarter}/admin-key.pgak 파일이 없습니다. 먼저 npm run quarter 를 실행하세요.`);
  }
  const keys = openAdminKey(fs.readFileSync(keyFile), await getPassword(false));
  const approval = issueApproval(keys, request.devicePublic);

  const base = path.join(OUT, `activation-key_${deviceNumber(request.devicePublic)}_${quarter}`);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${base}.png`, qrPng(approval));
  fs.writeFileSync(`${base}.txt`, toText(approval) + '\n');
  console.log(`기기 번호: ${deviceNumber(request.devicePublic)} (${request.dept} ${request.name})`);
  console.log(`활성화 키 QR: ${path.relative(ROOT, base)}.png`);
  console.log(`활성화 키 코드: ${path.relative(ROOT, base)}.txt`);
}

main().catch(e => {
  console.error(`발급 실패: ${e instanceof Error ? e.message : String(e)}`);
  process.exitCode = 1;
});
