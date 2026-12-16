/// <reference types="node" />
/**
 * 분기 빌드 스크립트.
 *
 *   npm run quarter -- 2027Q1
 *
 * 하는 일
 *   1. 그 분기의 관리자 키 파일(secrets/2027Q1/admin-key.pgak)이 없으면 새 키를 만들어 저장합니다.
 *      이미 있으면 비밀번호로 열어 같은 키를 다시 씁니다. 분기 중에 내용만 고쳐 다시 빌드해도
 *      이미 발급한 활성화 승인이 그대로 유효합니다.
 *   2. dist/content/ 의 콘텐츠와 서류 그림을 콘텐츠 열쇠로 잠가 dist/secure/content.pack 을 만듭니다.
 *   3. 일반용 앱에 넣을 공개 정보(분기, 관리자 공개키)를 dist/secure/activation.json 에 씁니다.
 *
 * 비밀번호는 물어봅니다. 자동 실행에서는 환경 변수 PATROL_ADMIN_PASSWORD 로 줄 수 있습니다.
 * secrets/ 폴더는 저장소에 올리지 않습니다 (.gitignore). 관리자 키 파일과 비밀번호를 잃으면
 * 그 분기에는 더 이상 승인을 발급할 수 없습니다.
 *
 * 설계는 docs/07-activation.md 7장을 보세요.
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import {
  buildPack,
  formatQuarter,
  generateQuarterKeys,
  lastDayOfQuarter,
  openAdminKey,
  parseQuarter,
  readPack,
  sealAdminKey,
  type PackFile,
  type QuarterKeys,
} from './lib';

const ROOT = path.resolve(__dirname, '..', '..');
const CONTENT_OUT = path.join(ROOT, 'dist', 'content');
const SECURE_OUT = path.join(ROOT, 'dist', 'secure');
const SECRETS_DIR = path.join(ROOT, 'secrets');
const MIN_PASSWORD_LENGTH = 8;

function rel(abs: string): string {
  return path.relative(ROOT, abs).split(path.sep).join('/');
}

/** 화면에 글자가 보이지 않게 한 줄을 입력받습니다. */
function askHidden(question: string): Promise<string> {
  return new Promise(resolve => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const out = rl as unknown as { _writeToOutput: (s: string) => void };
    let muted = false;
    out._writeToOutput = (s: string) => {
      if (!muted) {
        process.stdout.write(s);
      }
    };
    rl.question(question, answer => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
    muted = true;
  });
}

async function getPassword(isNew: boolean): Promise<string> {
  const fromEnv = process.env.PATROL_ADMIN_PASSWORD;
  if (fromEnv !== undefined) {
    if (isNew && fromEnv.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`비밀번호는 ${MIN_PASSWORD_LENGTH}자 이상이어야 합니다.`);
    }
    return fromEnv;
  }
  if (!process.stdin.isTTY) {
    throw new Error(
      '비밀번호를 입력받을 수 없습니다. 터미널에서 직접 실행하거나 환경 변수 PATROL_ADMIN_PASSWORD 를 주세요.',
    );
  }
  if (!isNew) {
    return askHidden('관리자 키 파일의 비밀번호: ');
  }
  const first = await askHidden(`새 관리자 키 파일의 비밀번호 (${MIN_PASSWORD_LENGTH}자 이상): `);
  if (first.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`비밀번호는 ${MIN_PASSWORD_LENGTH}자 이상이어야 합니다.`);
  }
  const second = await askHidden('한 번 더 입력: ');
  if (first !== second) {
    throw new Error('두 번 입력한 비밀번호가 다릅니다.');
  }
  return first;
}

function listFiles(dir: string): string[] {
  const out: string[] = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      out.push(...listFiles(abs));
    } else if (ent.isFile()) {
      out.push(abs);
    }
  }
  return out;
}

/** dist/content/ 에서 묶음에 넣을 파일을 모읍니다. */
function collectFiles(): PackFile[] {
  for (const required of ['content.json', 'manifest.json']) {
    if (!fs.existsSync(path.join(CONTENT_OUT, required))) {
      throw new Error(
        `${rel(path.join(CONTENT_OUT, required))} 파일이 없습니다. 먼저 npm run content 를 실행하세요.`,
      );
    }
  }
  const files: PackFile[] = [
    { name: 'content.json', data: fs.readFileSync(path.join(CONTENT_OUT, 'content.json')) },
    { name: 'manifest.json', data: fs.readFileSync(path.join(CONTENT_OUT, 'manifest.json')) },
  ];
  const assets = path.join(CONTENT_OUT, 'assets');
  if (fs.existsSync(assets)) {
    for (const abs of listFiles(assets)) {
      if (path.basename(abs) === '.gitkeep') {
        continue;
      }
      files.push({
        name: path.relative(CONTENT_OUT, abs).split(path.sep).join('/'),
        data: fs.readFileSync(abs),
      });
    }
  }
  return files;
}

async function loadOrCreateKeys(quarterText: string): Promise<{ keys: QuarterKeys; created: boolean; keyFile: string }> {
  const quarter = parseQuarter(quarterText);
  const keyFile = path.join(SECRETS_DIR, formatQuarter(quarter), 'admin-key.pgak');
  if (fs.existsSync(keyFile)) {
    const keys = openAdminKey(fs.readFileSync(keyFile), await getPassword(false));
    if (formatQuarter(keys.quarter) !== formatQuarter(quarter)) {
      throw new Error(
        `${rel(keyFile)} 는 ${formatQuarter(keys.quarter)} 분기의 키 파일입니다. 폴더 이름과 맞지 않습니다.`,
      );
    }
    return { keys, created: false, keyFile };
  }
  const password = await getPassword(true);
  const keys = generateQuarterKeys(quarter);
  fs.mkdirSync(path.dirname(keyFile), { recursive: true });
  // 'wx': 같은 이름의 파일이 그 사이에 생겼다면 덮어쓰지 않고 멈춥니다.
  fs.writeFileSync(keyFile, sealAdminKey(keys, password), { flag: 'wx' });
  return { keys, created: true, keyFile };
}

async function main() {
  const arg = process.argv.slice(2).find(a => !a.startsWith('-'));
  if (!arg) {
    throw new Error('분기를 적어 주세요. 예: npm run quarter -- 2027Q1');
  }
  const files = collectFiles();
  const { keys, created, keyFile } = await loadOrCreateKeys(arg);

  const pack = buildPack(keys.quarter, keys.contentKey, files);
  // 방금 만든 묶음을 다시 풀어 내용이 같은지 확인합니다.
  const check = readPack(pack, keys.contentKey);
  if (
    check.files.length !== files.length ||
    !files.every(f => check.files.find(x => x.name === f.name)?.data.equals(f.data))
  ) {
    throw new Error('만든 묶음을 다시 풀었더니 내용이 다릅니다. 묶음을 쓰지 않고 멈춥니다.');
  }

  const manifest = JSON.parse(fs.readFileSync(path.join(CONTENT_OUT, 'manifest.json'), 'utf8')) as {
    contentVersion?: string;
  };
  fs.rmSync(SECURE_OUT, { recursive: true, force: true });
  fs.mkdirSync(SECURE_OUT, { recursive: true });
  fs.writeFileSync(path.join(SECURE_OUT, 'content.pack'), pack);
  fs.writeFileSync(
    path.join(SECURE_OUT, 'activation.json'),
    JSON.stringify(
      {
        formatVersion: 1,
        quarter: formatQuarter(keys.quarter),
        lastDay: lastDayOfQuarter(keys.quarter),
        adminPublic: keys.adminPublic.toString('hex'),
        contentVersion: manifest.contentVersion ?? '',
      },
      null,
      2,
    ) + '\n',
    'utf8',
  );

  const images = files.length - 2;
  console.log('');
  console.log(`분기: ${formatQuarter(keys.quarter)} (만료: ${lastDayOfQuarter(keys.quarter)} 24시, 한국 시간)`);
  console.log(
    created
      ? `관리자 키 파일을 새로 만들었습니다: ${rel(keyFile)}`
      : `기존 관리자 키 파일을 그대로 썼습니다: ${rel(keyFile)} (이미 발급한 승인은 계속 유효합니다)`,
  );
  console.log(
    `콘텐츠 묶음: ${rel(path.join(SECURE_OUT, 'content.pack'))} (콘텐츠 1개, 목록 1개, 그림 ${images}개, ${pack.length.toLocaleString('ko-KR')}바이트)`,
  );
  console.log(`공개 정보: ${rel(path.join(SECURE_OUT, 'activation.json'))}`);
  if (created) {
    console.log('');
    console.log('관리자 키 파일과 비밀번호를 노트북 밖에도 한 부 보관하세요.');
    console.log('둘 중 하나라도 잃으면 이 분기에는 활성화 승인을 더 발급할 수 없습니다.');
  }
}

main().catch(e => {
  console.error('');
  console.error(`분기 빌드 실패: ${e instanceof Error ? e.message : String(e)}`);
  process.exitCode = 1;
});
