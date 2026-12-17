/* eslint-env jest */

// Native splash module is not available in Jest (react-native-bootsplash README).
jest.mock('react-native-bootsplash', () => {
  return {
    hide: jest.fn().mockResolvedValue(),
    isVisible: jest.fn(),
    useHideAnimation: jest.fn().mockReturnValue({
      container: {},
      logo: { source: 0 },
      brand: { source: 0 },
    }),
  };
});

// 안전 영역 값을 고정합니다 (react-native-safe-area-context 공식 mock).
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

// MMKV는 네이티브(Nitro) 모듈이라 테스트에서는 메모리 저장소로 대신합니다.
jest.mock('react-native-mmkv', () => {
  const { useCallback, useState } = require('react');
  const store = new Map();
  const createMMKV = () => ({
    getBoolean: key => store.get(key) === 'true',
    getString: key => store.get(key),
    set: (key, value) => store.set(key, String(value)),
    remove: key => store.delete(key),
    clearAll: () => store.clear(),
  });
  const useMMKVObject = key => {
    const [value, setValue] = useState(() =>
      store.has(key) ? JSON.parse(store.get(key)) : undefined,
    );
    const set = useCallback(
      next =>
        setValue(prev => {
          const v = typeof next === 'function' ? next(prev) : next;
          if (v == null) {
            store.delete(key);
          } else {
            store.set(key, JSON.stringify(v));
          }
          return v;
        }),
      [key],
    );
    return [value, set];
  };
  const useMMKVString = key => {
    const [value, setValue] = useState(() => store.get(key));
    const set = useCallback(
      v => {
        if (v == null) {
          store.delete(key);
        } else {
          store.set(key, v);
        }
        setValue(v);
      },
      [key],
    );
    return [value, set];
  };
  return { createMMKV, useMMKVObject, useMMKVString };
});

// 활성화 네이티브 모듈. 테스트에서는 암호화하지 않은 dist/content/ 를 바로 읽습니다.
jest.mock('../src/specs/NativePatrolActivation', () => {
  const fs = require('fs');
  const path = require('path');
  const file = name => path.join(__dirname, '..', 'dist', 'content', name);
  return {
    __esModule: true,
    default: {
      getInfo: jest.fn(async () => ({
        quarter: '2026Q4',
        quarterLabel: '2026년 4분기',
        lastDay: '2026-12-31',
        deviceNumber: 'A3F9-82C1',
      })),
      getStatus: jest.fn(async () => ({ state: 'ACTIVE', daysLeft: 30 })),
      saveRequestImage: jest.fn(async () => ({ displayName: '', uri: '' })),
      getRequestText: jest.fn(async () => ''),
      copyText: jest.fn(async () => undefined),
      activateFromGallery: jest.fn(async () => false),
      activateFromCamera: jest.fn(async () => false),
      activateWithCode: jest.fn(async () => undefined),
      readText: jest.fn(async name => fs.readFileSync(file(name), 'utf8')),
      readImage: jest.fn(async () => ({
        uri: 'data:image/png;base64,',
        width: 1240,
        height: 1754,
      })),
    },
  };
});
