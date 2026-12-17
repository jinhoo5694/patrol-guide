/// <reference types="node" />
/** 관리자 키 파일의 비밀번호 입력. 분기 빌드와 개발용 발급 도구가 함께 씁니다. */
import readline from 'node:readline';

const MIN_PASSWORD_LENGTH = 8;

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

export async function getPassword(isNew: boolean): Promise<string> {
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
