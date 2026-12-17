/**
 * 관리자 앱: 처음 설정, 잠금, 신청 읽기, 발급, 대장 검색, 복원
 * @format
 */

import { AppState, Text, TextInput } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { AdminApp } from '../src/admin/AdminApp';
import { ledgerQuarters, searchLedger } from '../src/admin/ledger';
import { strings } from '../src/admin/strings';
import PatrolAdmin, {
  type AdminState,
  type IssueTarget,
  type LedgerItem,
} from '../src/specs/NativePatrolAdmin';

jest.mock('../src/specs/NativePatrolAdmin', () => {
  const names = [
    'getState',
    'createPassword',
    'unlock',
    'lock',
    'changePassword',
    'pickKeyFile',
    'openKeyFile',
    'readRequestFromGallery',
    'readRequestFromCamera',
    'readRequestFromCode',
    'issue',
    'getReissueTargets',
    'exclude',
    'getLedger',
    'updateEntry',
    'exportLedger',
    'pickBackupFolder',
    'pickBackupFile',
    'restoreBackup',
    'shareFile',
    'copyText',
  ];
  return {
    __esModule: true,
    default: Object.fromEntries(names.map(n => [n, jest.fn()])),
  };
});

const native = PatrolAdmin as unknown as Record<string, jest.Mock>;

const READY: AdminState = {
  phase: 'OPEN',
  hasKey: true,
  keys: [
    {
      quarter: '2026Q4',
      quarterLabel: '2026년 4분기',
      lastDay: '2026-12-31',
      daysLeft: 14,
    },
  ],
  reissueCount: 0,
  backupFolder: '키발급기 백업',
  backupAt: '',
  backupFailed: false,
};

const TARGET: IssueTarget = {
  devicePublic: '02ab',
  deviceNumber: 'A3F9-82C1',
  quarter: '2026Q4',
  quarterLabel: '2026년 4분기',
  dept: '시험지구대',
  name: '경위 홍길동',
  lastIssuedAt: '',
  lastIssuedName: '',
  lastIssuedQuarterLabel: '',
};

const item = (patch: Partial<LedgerItem>): LedgerItem => ({
  id: 'x',
  number: 1,
  issuedAt: '2026-12-17 14:20',
  quarter: '2026Q4',
  quarterLabel: '2026년 4분기',
  dept: '시험지구대 순찰1팀',
  name: '경위 홍길동',
  deviceNumber: 'A3F9-82C1',
  devicePublic: '02ab',
  status: '발급',
  ...patch,
});

let renderer: ReactTestRenderer.ReactTestRenderer;

function texts(): string[] {
  return renderer.root
    .findAllByType(Text)
    .map(x => [x.props.children].flat(Infinity).join('').replace(/⁠/g, ''));
}

async function open(state: Partial<AdminState> = {}) {
  native.getState.mockResolvedValue({ ...READY, ...state });
  await act(async () => {
    renderer = ReactTestRenderer.create(<AdminApp />);
  });
}

/** 뒤에 깔린 화면에 같은 이름의 버튼이 있을 수 있어 맨 위(마지막) 것을 누릅니다 */
async function press(label: string) {
  const buttons = renderer.root.findAll(
    node =>
      typeof node.props.onPress === 'function' && node.props.label === label,
  );
  const button = buttons[buttons.length - 1];
  await act(async () => {
    button.props.onPress();
  });
}

async function type(label: string, text: string) {
  const input = renderer.root
    .findAllByType(TextInput)
    .find(x => x.props.accessibilityLabel === label);
  await act(async () => input!.props.onChangeText(text));
}

const failWith = (code: string, message = '') =>
  Object.assign(new Error(message), { code });

beforeEach(() => {
  native.getLedger.mockResolvedValue([]);
  native.getReissueTargets.mockResolvedValue([]);
});

afterEach(async () => {
  await act(async () => renderer?.unmount());
  jest.clearAllMocks();
});

test('처음에는 비밀번호를 두 번 맞게 넣어야 만든다', async () => {
  const t = strings.password;
  await open({ phase: 'NEW', hasKey: false, keys: [], backupFolder: '' });
  await type(t.label, '1234');
  await press(t.create);
  expect(texts()).toContain(t.tooShort);
  await type(t.label, 'test-password');
  await type(t.again, 'test-passwore');
  await press(t.create);
  expect(texts()).toContain(t.mismatch);
  expect(native.createPassword).not.toHaveBeenCalled();

  native.createPassword.mockResolvedValueOnce({
    ...READY,
    hasKey: false,
    keys: [],
  });
  await type(t.again, 'test-password');
  await press(t.create);
  expect(native.createPassword).toHaveBeenCalledWith('test-password');
  expect(texts()).toContain(strings.keyFile.pick);
});

test('키 파일을 열기 전과 백업 폴더를 정하기 전에는 발급 버튼이 없다', async () => {
  await open({ hasKey: false, keys: [], backupFolder: '' });
  expect(texts()).toContain(strings.keyFile.pick);
  expect(texts()).not.toContain(strings.keyFile.open);
  expect(texts()).not.toContain(strings.home.load);

  native.pickKeyFile.mockResolvedValueOnce({
    name: 'admin-key.pgak',
    needsPassword: true,
  });
  await press(strings.keyFile.pick);
  expect(texts()).toContain('admin-key.pgak');
  native.openKeyFile.mockRejectedValueOnce(failWith('BAD_PASSWORD'));
  await type(strings.keyFile.password, 'wrong');
  await press(strings.keyFile.open);
  expect(texts()).toContain(strings.errors.badPassword);

  native.openKeyFile.mockResolvedValueOnce(READY.keys[0]);
  native.getState.mockResolvedValue({ ...READY, backupFolder: '' });
  await press(strings.keyFile.open);
  expect(texts()).toContain(strings.backup.choose);
  expect(texts()).not.toContain(strings.home.load);

  native.getState.mockResolvedValue(READY);
  native.pickBackupFolder.mockResolvedValueOnce(READY);
  await press(strings.backup.choose);
  expect(texts()).toContain(strings.home.load);
});

test('잠겨 있으면 비밀번호만 묻는다', async () => {
  await open({ phase: 'LOCKED' });
  expect(texts()).not.toContain(strings.home.ledger);
  native.unlock.mockRejectedValueOnce(failWith('BAD_PASSWORD'));
  await type(strings.password.label, 'wrong');
  await press(strings.password.unlock);
  expect(texts()).toContain(strings.errors.badPassword);
  native.getState.mockResolvedValue(READY);
  native.unlock.mockResolvedValueOnce(READY);
  await press(strings.password.unlock);
  expect(texts()).toContain(strings.home.ledger);
});

test('5분 넘게 벗어났다 돌아오면 잠긴다', async () => {
  const listen = AppState.addEventListener as unknown as jest.Mock;
  await open();
  native.lock.mockResolvedValue({ ...READY, phase: 'LOCKED' });
  const go = (state: string) =>
    act(async () =>
      listen.mock.calls
        .filter(([event]) => event === 'change')
        .forEach(([, listener]) => listener(state)),
    );
  const now = jest.spyOn(Date, 'now');
  now.mockReturnValue(1_000_000);
  await go('background');
  now.mockReturnValue(1_000_000 + 60_000);
  await go('active');
  expect(native.lock).not.toHaveBeenCalled();
  await go('background');
  now.mockReturnValue(1_000_000 + 60_000 + 5 * 60_000);
  await go('active');
  now.mockRestore();
  expect(native.lock).toHaveBeenCalled();
  expect(texts()).toContain(strings.password.unlock);
});

test('끝난 분기의 키만 있으면 신청을 읽을 수 없다', async () => {
  await open({ keys: [] });
  expect(texts()).toContain(strings.keyFile.none);
  expect(texts()).not.toContain(strings.home.load);
  expect(texts()).not.toContain(strings.home.fallback);
  expect(texts()).toContain(strings.home.ledger);
});

test('신청을 읽고, 고쳐서 발급하고, 결과를 보낸다', async () => {
  await open();
  expect(texts()).not.toContain(strings.issue.submit);
  native.readRequestFromGallery.mockResolvedValueOnce(TARGET);
  await press(strings.home.load);
  expect(texts()).toContain('A3F9-82C1');

  await type(strings.issue.name, ' ');
  await press(strings.issue.submit);
  expect(texts()).toContain(strings.issue.nameRequired);
  expect(native.issue).not.toHaveBeenCalled();

  native.issue.mockResolvedValueOnce({
    imageUri: 'content://image/1',
    imageName: '활성화키.png',
    code: 'ABCDE',
    name: '경감 홍길동',
    deviceNumber: 'A3F9-82C1',
    backupFailed: true,
  });
  await type(strings.issue.name, '경감 홍길동');
  await press(strings.issue.submit);
  expect(native.issue).toHaveBeenCalledWith(
    '02ab',
    '2026Q4',
    '시험지구대',
    '경감 홍길동',
  );
  expect(texts()).toContain(strings.issued.saved);
  expect(texts()).toContain(strings.backup.failed);
  expect(texts()).not.toContain(strings.issue.submit);
  await press(strings.issued.send);
  expect(native.shareFile).toHaveBeenCalledWith(
    'content://image/1',
    'image/png',
  );
});

test('이미 발급한 기기면 알려 준다', async () => {
  await open();
  native.readRequestFromCamera.mockResolvedValueOnce({
    ...TARGET,
    lastIssuedAt: '2026-12-16 09:00',
    lastIssuedName: '경위 홍길동',
    lastIssuedQuarterLabel: '2026년 4분기',
  });
  await press(strings.home.scan);
  expect(texts()).toContain(
    strings.issue.already('2026-12-16 09:00', '경위 홍길동', '2026년 4분기'),
  );
});

test('사진을 고르지 않고 닫으면 아무 안내도 하지 않는다', async () => {
  await open();
  const before = texts();
  native.readRequestFromGallery.mockResolvedValueOnce(null);
  await press(strings.home.load);
  expect(texts()).toEqual(before);
});

test('신청을 읽지 못한 이유마다 다른 문구를 보여 준다', async () => {
  const e = strings.errors;
  await open();
  const cases: [string, string, string][] = [
    ['WRONG_TYPE', '', e.activationQr],
    ['NO_KEY', '2027년 1분기', e.noKey('2027년 1분기')],
    ['REQUEST_EXPIRED', '2026년 3분기', e.requestExpired('2026년 3분기')],
    ['DAMAGED', '', e.damagedQr],
    ['NO_QR', '', e.noQr],
    ['알 수 없음', '', e.failed],
  ];
  for (const [code, message, shown] of cases) {
    native.readRequestFromGallery.mockRejectedValueOnce(
      failWith(code, message),
    );
    await press(strings.home.load);
    expect(texts()).toContain(shown);
  }
  await press(strings.home.fallback);
  await press(strings.home.submitCode);
  expect(texts()).toContain(strings.home.codeRequired);
  await type(strings.home.code, 'ABCDE');
  native.readRequestFromCode.mockRejectedValueOnce(failWith('TRUNCATED'));
  await press(strings.home.submitCode);
  expect(texts()).toContain(e.truncatedCode);
});

test('첫 화면의 안내는 다른 화면에 다녀오면 지워진다', async () => {
  const text = strings.errors.noKey('2027년 1분기');
  await open();
  native.readRequestFromGallery.mockRejectedValueOnce(
    failWith('NO_KEY', '2027년 1분기'),
  );
  await press(strings.home.load);
  expect(texts()).toContain(text);
  await press(strings.home.ledger);
  expect(texts()).not.toContain(text);
});

test('대장에서 이름을 고치면 저장 버튼이, 고치지 않으면 다시 발급 버튼이 보인다', async () => {
  await open();
  native.getLedger.mockResolvedValue([item({ id: 'a' })]);
  await press(strings.home.ledger);
  const row = renderer.root.findAll(
    node =>
      typeof node.props.onPress === 'function' && node.props.item?.id === 'a',
  )[0];
  await act(async () => row.props.onPress());
  expect(texts()).toContain(strings.entry.reissue);
  expect(texts()).not.toContain(strings.entry.save);
  await type(strings.issue.name, '경감 홍길동');
  expect(texts()).not.toContain(strings.entry.reissue);
  await press(strings.entry.save);
  expect(native.updateEntry).toHaveBeenCalledWith(
    'a',
    '시험지구대 순찰1팀',
    '경감 홍길동',
  );
  expect(texts()).toContain(strings.entry.saved);
});

test('다른 설치의 백업은 비밀번호를 묻고, 결과를 알려 준다', async () => {
  const t = strings.backup;
  await open();
  await press(strings.home.ledger);
  await press(t.restore);
  native.pickBackupFile.mockResolvedValueOnce({
    name: '백업.pgbk',
    needsPassword: true,
  });
  await press(t.pick);
  native.restoreBackup.mockRejectedValueOnce(failWith('BAD_PASSWORD'));
  await type(t.password, 'wrong');
  await press(t.restore);
  native.restoreBackup.mockResolvedValueOnce({
    added: 3,
    updated: 0,
    total: 3,
  });
  expect(texts()).toContain(strings.errors.badPassword);
  await type(t.password, 'old-password');
  await press(t.restore);
  expect(native.restoreBackup).toHaveBeenLastCalledWith('old-password');
  expect(texts()).toContain(t.restored(3, 0, 3));
});

test('앱 비밀번호는 현재 비밀번호가 맞고 새 비밀번호가 두 번 같아야 바뀐다', async () => {
  const t = strings.password;
  await open();
  await press(strings.home.manage);
  await press(t.change);
  expect(texts()).toContain(t.changeGuide);
  await press(t.submitChange);
  expect(texts()).toContain(t.currentRequired);
  await type(t.current, 'wrong-password');
  await type(t.next, '1234567');
  await press(t.submitChange);
  expect(texts()).toContain(t.nextTooShort);
  await type(t.next, 'new-password');
  await type(t.nextAgain, 'new-passwore');
  await press(t.submitChange);
  expect(texts()).toContain(t.nextMismatch);
  expect(native.changePassword).not.toHaveBeenCalled();

  await type(t.nextAgain, 'new-password');
  native.changePassword.mockRejectedValueOnce(
    failWith('WRONG_CURRENT_PASSWORD'),
  );
  await press(t.submitChange);
  expect(texts()).toContain(strings.errors.wrongCurrentPassword);
  expect(texts()).not.toContain(t.changed);

  native.changePassword.mockResolvedValueOnce({ ...READY, backupFailed: true });
  await type(t.current, 'old-password');
  await press(t.submitChange);
  expect(native.changePassword).toHaveBeenLastCalledWith(
    'old-password',
    'new-password',
  );
  expect(texts()).toContain(t.changed);
  expect(texts()).toContain(strings.backup.failed);
  // 끝나면 입력한 비밀번호를 화면에 남기지 않는다.
  const left = renderer.root
    .findAllByType(TextInput)
    .filter(x =>
      [t.current, t.next, t.nextAgain].includes(x.props.accessibilityLabel),
    );
  expect(left.map(x => x.props.value)).toEqual(['', '', '']);
});

describe('대장 검색', () => {
  const items = [
    item({ id: '1' }),
    item({ id: '2', name: '순경 김철수', deviceNumber: '0ED1-E5C5' }),
    item({
      id: '3',
      dept: '',
      name: '경사 이영희',
      quarter: '2027Q1',
      quarterLabel: '2027년 1분기',
    }),
  ];
  const ids = (query: string) => searchLedger(items, query).map(x => x.id);

  test('최근 것부터 보여 주고 소속, 이름, 기기 번호로 찾는다', () => {
    expect(ids('')).toEqual(['3', '2', '1']);
    expect(ids('김철수')).toEqual(['2']);
    expect(ids('0ed1e5c5')).toEqual(['2']);
    expect(ids('시험 홍길동')).toEqual(['1']);
    expect(ids('없는 사람')).toEqual([]);
  });

  test('분기는 최근 것부터 하나씩', () => {
    expect(ledgerQuarters(items).map(q => q.quarter)).toEqual([
      '2027Q1',
      '2026Q4',
    ]);
  });
});
