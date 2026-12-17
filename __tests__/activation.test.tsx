/**
 * 앱 잠금: 활성화 전, 활성화, 실패 이유, 만료, 만료 임박 표시
 * @format
 */

import { AppState, Text, TextInput } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import App from '../App';
import PatrolActivation from '../src/specs/NativePatrolActivation';
import { storage } from '../src/storage/storage';
import { ko } from '../src/strings/ko';

const native = PatrolActivation as unknown as Record<string, jest.Mock>;
const t = ko.activation;
const content = require('../dist/content/content.json');

let renderer: ReactTestRenderer.ReactTestRenderer;

function texts(): string[] {
  return renderer.root
    .findAllByType(Text)
    .map(x => [x.props.children].flat(Infinity).join('').replace(/⁠/g, ''));
}

async function open(state: string, daysLeft = 30) {
  native.getStatus.mockResolvedValue({ state, daysLeft });
  await act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });
}

async function press(label: string) {
  const button = renderer.root.findAll(
    node =>
      typeof node.props.onPress === 'function' && node.props.label === label,
  )[0];
  await act(async () => {
    button.props.onPress();
  });
}

const failWith = (code: string) => Object.assign(new Error(code), { code });

beforeEach(() => {
  storage.clearAll();
  storage.set(
    'activation.v1',
    JSON.stringify({ step: 2, dept: '', name: '경위 홍길동', sentAs: 'qr' }),
  );
});

afterEach(async () => {
  await act(async () => renderer.unmount());
  jest.clearAllMocks();
});

test('활성화 전에는 잠금 화면만 보이고 콘텐츠를 읽지 않는다', async () => {
  await open('NOT_ACTIVATED');
  expect(texts()).toContain(t.loadApproval);
  expect(texts()).not.toContain(content.domains[0].title);
  expect(native.readText).not.toHaveBeenCalled();
});

test('갤러리에서 활성화하면 매뉴얼이 열린다', async () => {
  await open('NOT_ACTIVATED');
  native.activateFromGallery.mockImplementationOnce(async () => {
    native.getStatus.mockResolvedValue({ state: 'ACTIVE', daysLeft: 30 });
    return true;
  });
  await press(t.loadApproval);
  expect(texts()).toContain(content.domains[0].title);
  expect(texts()).not.toContain(t.loadApproval);
});

test('사진을 고르지 않고 닫으면 아무 안내도 하지 않는다', async () => {
  await open('NOT_ACTIVATED');
  const before = texts();
  await press(t.loadApproval);
  expect(texts()).toEqual(before);
});

test('실패 이유마다 다른 문구를 보여 준다', async () => {
  await open('NOT_ACTIVATED');
  const cases: [string, string][] = [
    ['WRONG_TYPE', t.errors.requestQr],
    ['WRONG_DEVICE', t.errors.wrongDevice],
    ['WRONG_QUARTER', t.errors.wrongQuarter],
    ['DAMAGED', t.errors.damagedQr],
    ['AUTH_FAILED', t.errors.authFailed],
    ['NO_QR', t.errors.noQr],
    ['알 수 없음', t.errors.failed],
  ];
  for (const [code, message] of cases) {
    native.activateFromGallery.mockRejectedValueOnce(failWith(code));
    await press(t.loadApproval);
    expect(texts()).toContain(message);
  }
  native.activateFromCamera.mockRejectedValueOnce(failWith('CAMERA_DENIED'));
  await press(t.scanApproval);
  expect(texts()).toContain(t.errors.cameraDenied);
});

test('문자 코드로 활성화한다', async () => {
  await open('NOT_ACTIVATED');
  await press(t.fallback);
  await press(t.submitApprovalCode);
  expect(texts()).toContain(t.codeRequired);
  expect(native.activateWithCode).not.toHaveBeenCalled();

  await act(async () => {
    renderer.root.findByType(TextInput).props.onChangeText('ABCDE');
  });
  native.activateWithCode.mockRejectedValueOnce(failWith('TRUNCATED'));
  await press(t.submitApprovalCode);
  expect(native.activateWithCode).toHaveBeenCalledWith('ABCDE');
  expect(texts()).toContain(t.errors.truncatedCode);
});

test.each(['EXPIRED', 'CLOCK_BACK'] as const)(
  '%s 상태에서는 안내만 보이고 활성화 버튼이 없다',
  async state => {
    await open(state);
    expect(texts()).toContain(t.blocked[state]);
    expect(texts()).not.toContain(t.loadApproval);
    expect(texts()).not.toContain(t.fallback);
  },
);

test('쓰는 중에 만료되면 앱으로 돌아올 때 잠긴다', async () => {
  // react-native의 jest 설정이 이미 jest.fn으로 바꿔 둔 함수입니다.
  const listen = AppState.addEventListener as unknown as jest.Mock;
  await open('ACTIVE');
  expect(texts()).toContain(content.domains[0].title);
  native.getStatus.mockResolvedValue({ state: 'EXPIRED', daysLeft: -1 });
  await act(async () => {
    listen.mock.calls
      .filter(([type]) => type === 'change')
      .forEach(([, listener]) => listener('active'));
  });
  expect(texts()).toContain(t.blocked.EXPIRED);
  expect(texts()).not.toContain(content.domains[0].title);
});

test.each([
  [15, null],
  [14, '만료 14일 전'],
  [1, '만료 1일 전'],
  [0, '오늘 만료'],
])('만료까지 %i일이면 머리 영역 표시는 %s', async (days, label) => {
  await open('ACTIVE', days);
  const shown = texts().filter(x => /^만료 \d+일 전$|^오늘 만료$/.test(x));
  expect(new Set(shown)).toEqual(new Set(label ? [label] : []));
});
