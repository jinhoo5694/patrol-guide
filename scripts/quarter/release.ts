/// <reference types="node" />
/**
 * 배포용 APK 만들기. 분기마다 이 명령 하나로 끝냅니다.
 *
 *   npm run release -- 2027Q1
 *   npm run release -- 2026Q4 --note "시험용"     (안내.txt 맨 위에 적을 말)
 *
 * 하는 일
 *   1. 콘텐츠 검사 (npm run content)
 *   2. 관리자 키 파일 만들기 또는 다시 쓰기, 콘텐츠 암호화 (index.ts 의 buildQuarter)
 *   3. 일반용 앱과 관리자 앱의 출시용 APK 빌드
 *   4. APK 검사: 평문 콘텐츠, 관리자 키, 인터넷 권한, 서명 인증서, 버전
 *   5. 저장소 옆의 _release/<분기>/ 에 APK 두 개, 관리자 키 파일 사본, 안내.txt 저장
 *
 * 검사에서 하나라도 걸리면 _release/ 에 아무것도 쓰지 않고 멈춥니다.
 * 비밀번호는 물어봅니다. 자동 실행에서는 환경 변수 PATROL_ADMIN_PASSWORD 로 줄 수 있습니다.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { buildQuarter } from './index';
import { contentSentences, findApkProblems, readZip } from './apk';
import { formatQuarter, lastDayOfQuarter, parseQuarter, versionCodeOf, type QuarterKeys } from './lib';

const ROOT = path.resolve(__dirname, '..', '..');
const RELEASE_DIR = path.resolve(ROOT, '..', '_release');
const SECURE_DIR = path.join(ROOT, 'dist', 'secure');
const SIGNER_NAME = 'CN=Relational Crime Field Manual';
const WINDOWS = process.platform === 'win32';

interface Apk {
  edition: 'user' | 'admin';
  /** 안내에 쓰는 이름 */
  label: string;
  outName: string;
  applicationId: string;
}

interface BuiltApk extends Apk {
  data: Buffer;
  /** 서명 인증서의 SHA-256 지문 */
  signer: string;
}

const sha256 = (data: Buffer) => createHash('sha256').update(data).digest('hex');

/** 외부 명령을 실행하고 출력을 돌려줍니다. show 면 화면에 그대로 보여 줍니다. */
function run(command: string, args: string[], show = false): string {
  // .bat 파일은 셸을 거쳐야 실행됩니다. 경로에 빈칸이 있을 수 있어 따옴표로 감쌉니다.
  const viaShell = command.endsWith('.bat');
  const quote = (s: string) => (viaShell ? `"${s}"` : s);
  const result = spawnSync(quote(command), args.map(quote), {
    cwd: path.join(ROOT, 'android'),
    shell: viaShell,
    encoding: 'utf8',
    stdio: show ? 'inherit' : 'pipe',
  });
  if (result.error || result.status !== 0) {
    const why = result.error?.message ?? result.stderr?.trim() ?? '';
    throw new Error(`${path.basename(command)} 실행이 실패했습니다. ${why}`.trim());
  }
  return result.stdout ?? '';
}

/** 안드로이드 SDK의 build-tools 폴더. 버전은 android/build.gradle 과 같습니다. */
function buildTools(): string {
  const gradle = fs.readFileSync(path.join(ROOT, 'android', 'build.gradle'), 'utf8');
  const version = /buildToolsVersion = "([^"]+)"/.exec(gradle)?.[1] ?? '';
  const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT ?? '';
  const dir = path.join(sdk, 'build-tools', version);
  if (!sdk || !version || !fs.existsSync(dir)) {
    throw new Error(
      `안드로이드 SDK의 build-tools ${version} 을 찾을 수 없습니다. 환경 변수 ANDROID_HOME 을 확인하세요.`,
    );
  }
  return dir;
}

function buildApks(quarter: string, versionCode: number) {
  run(
    path.join(ROOT, 'android', WINDOWS ? 'gradlew.bat' : 'gradlew'),
    [
      ':app:assembleUserRelease',
      ':app:assembleAdminRelease',
      `-PpatrolVersionCode=${versionCode}`,
      `-PpatrolVersionName=${quarter}`,
    ],
    true,
  );
}

function checkApk(apk: Apk, quarter: string, versionCode: number, keys: QuarterKeys): BuiltApk {
  const dir = path.join(ROOT, 'android', 'app', 'build', 'outputs', 'apk', apk.edition, 'release');
  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'output-metadata.json'), 'utf8'));
  const file = path.join(dir, meta.elements[0].outputFile);
  const tools = buildTools();
  const problems: string[] = [];

  const badging = run(path.join(tools, WINDOWS ? 'aapt2.exe' : 'aapt2'), ['dump', 'badging', file]);
  const expected = `package: name='${apk.applicationId}' versionCode='${versionCode}' versionName='${quarter}'`;
  if (!badging.startsWith(expected)) {
    problems.push(`앱 이름이나 버전이 다릅니다: ${badging.split('\n')[0]}`);
  }
  if (/android\.permission\.(INTERNET|ACCESS_NETWORK_STATE)'/.test(badging)) {
    problems.push('인터넷 권한이 있습니다.');
  }
  if (badging.includes('application-debuggable')) {
    problems.push('개발용(debuggable) 앱입니다.');
  }

  let signer = '';
  if (file.endsWith('-unsigned.apk')) {
    problems.push('서명되지 않았습니다. 사용자 폴더의 .gradle/gradle.properties 에 서명 키 설정이 있는지 확인하세요.');
  } else {
    const certs = run(path.join(tools, WINDOWS ? 'apksigner.bat' : 'apksigner'), ['verify', '--print-certs', file]);
    const name = /certificate DN: (.+)/.exec(certs)?.[1].trim() ?? '';
    signer = /certificate SHA-256 digest: ([0-9a-f]{64})/.exec(certs)?.[1] ?? '';
    if (!name.split(', ').includes(SIGNER_NAME) || !signer) {
      problems.push(`서명 인증서가 배포용이 아닙니다: ${name || '확인할 수 없음'}`);
    }
  }

  const data = fs.readFileSync(file);
  const content = fs.readFileSync(path.join(ROOT, 'dist', 'content', 'content.json'), 'utf8');
  problems.push(
    ...findApkProblems(readZip(data), {
      edition: apk.edition,
      sentences: contentSentences(content),
      secrets: [keys.adminPrivate, keys.contentKey],
      secureFiles: ['content.pack', 'activation.json'].map(name => ({
        name,
        data: fs.readFileSync(path.join(SECURE_DIR, name)),
      })),
    }),
  );
  if (problems.length > 0) {
    throw new Error(`${apk.label} APK 검사에서 문제가 나왔습니다.\n  - ${problems.join('\n  - ')}`);
  }
  console.log(`${apk.label} APK 검사 통과`);
  return { ...apk, data, signer };
}

/**
 * 결과 폴더에 이 분기의 다른 관리자 키 파일이 있으면 멈춥니다. 저장소를 새로 받아 secrets/ 가 비어
 * 있을 때, 새 키를 만들어 이미 나눠 준 활성화 키를 못 쓰게 하는 일을 막습니다.
 */
function checkKeyCopy(copy: string, original: string) {
  if (!fs.existsSync(copy)) {
    return;
  }
  if (!fs.existsSync(original) || !fs.readFileSync(copy).equals(fs.readFileSync(original))) {
    throw new Error(
      `${copy} 가 이미 있고, ${path.relative(ROOT, original)} 와 다릅니다.\n` +
        '이 분기에 쓰던 키라면 그 파일을 secrets 폴더로 복사한 뒤 다시 실행하세요. 쓰지 않을 키라면 다른 곳으로 옮기세요.',
    );
  }
}

function guideText(quarter: string, lastDay: string, contentVersion: string, note: string, apks: BuiltApk[], key: string) {
  return [
    `${quarter} 배포 파일`,
    ...(note ? ['', note] : []),
    '',
    `만료: ${lastDay} 24시 (한국 시간)`,
    `콘텐츠 버전: ${contentVersion}`,
    '',
    ...apks.flatMap(a => [a.outName, `  ${a.label}. SHA-256 ${sha256(a.data)}`]),
    key,
    '  관리자 키 파일. 비밀번호와 따로 보관하고, 메신저 단체방에 올리지 마세요.',
    '',
    `서명 인증서 SHA-256: ${apks[0].signer}`,
    '지난 분기 안내.txt의 값과 같아야 덮어 설치할 수 있습니다.',
    '',
    '직원에게는 현장매뉴얼 APK만 보냅니다. 절차는 저장소의 docs/08-handover.md 를 보세요.',
    '',
  ].join('\r\n');
}

async function main() {
  const args = process.argv.slice(2);
  const noteAt = args.indexOf('--note');
  const note = noteAt >= 0 ? args.splice(noteAt, 2)[1] ?? '' : '';
  if (args.length !== 1) {
    throw new Error('분기를 적어 주세요. 예: npm run release -- 2027Q1');
  }
  const parsed = parseQuarter(args[0]);
  const quarter = formatQuarter(parsed);
  const lastDay = lastDayOfQuarter(parsed);
  if (Date.parse(`${lastDay}T24:00:00+09:00`) <= Date.now()) {
    throw new Error(`${quarter}는 이미 끝난 분기입니다 (${lastDay} 만료).`);
  }
  const versionCode = versionCodeOf(parsed);
  buildTools();

  const outDir = path.join(RELEASE_DIR, quarter);
  const keyCopy = `관리자키-${quarter}.pgak`;
  checkKeyCopy(path.join(outDir, keyCopy), path.join(ROOT, 'secrets', quarter, 'admin-key.pgak'));

  const { keys, keyFile } = await buildQuarter(quarter);
  console.log('\nAPK를 만듭니다. 몇 분 걸립니다.');
  buildApks(quarter, versionCode);

  const apks = (
    [
      { edition: 'user', label: '일반용 앱', outName: `현장매뉴얼-${quarter}.apk`, applicationId: 'com.patrolguide' },
      {
        edition: 'admin',
        label: '관리자 앱',
        outName: `매뉴얼키발급기-${quarter}.apk`,
        applicationId: 'com.patrolguide.admin',
      },
    ] satisfies Apk[]
  ).map(apk => checkApk(apk, quarter, versionCode, keys));
  if (apks[0].signer !== apks[1].signer) {
    throw new Error('두 APK의 서명 인증서가 다릅니다.');
  }

  const { contentVersion } = JSON.parse(fs.readFileSync(path.join(SECURE_DIR, 'activation.json'), 'utf8'));
  fs.mkdirSync(outDir, { recursive: true });
  for (const apk of apks) {
    fs.writeFileSync(path.join(outDir, apk.outName), apk.data);
  }
  fs.copyFileSync(keyFile, path.join(outDir, keyCopy));
  fs.writeFileSync(
    path.join(outDir, '안내.txt'),
    guideText(quarter, lastDay, contentVersion, note, apks, keyCopy),
    'utf8',
  );
  console.log(`\n완료: ${outDir}`);
  for (const name of [...apks.map(a => a.outName), keyCopy, '안내.txt']) {
    console.log(`  ${name}`);
  }
}

main().catch(e => {
  console.error('');
  console.error(`배포용 빌드 실패: ${e instanceof Error ? e.message : String(e)}`);
  process.exitCode = 1;
});
