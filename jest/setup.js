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
