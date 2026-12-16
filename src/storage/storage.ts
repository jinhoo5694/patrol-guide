import { useCallback } from 'react';
import { createMMKV, useMMKVObject } from 'react-native-mmkv';
import { appConfig } from '../config/app.config';

/** 기기 안에만 저장합니다. 기기 밖으로 보내지 않습니다 (기능 설계 5장). */
export const storage = createMMKV({ id: 'patrol-guide' });

const KEYS = {
  favorites: 'favorites.v1',
  recents: 'recents.v1',
  introSeen: 'intro.seen.v1',
  activation: 'activation.v1',
} as const;

/** 제작 안내 팝업을 이미 본 적이 있는지 */
export function isIntroSeen(): boolean {
  return storage.getBoolean(KEYS.introSeen) === true;
}

/** 제작 안내 팝업을 봤다고 기록합니다. 다음 실행부터는 자동으로 뜨지 않습니다. */
export function markIntroSeen(): void {
  storage.set(KEYS.introSeen, true);
}

/** 잠금 화면에서 하던 일. 앱을 껐다 켜도 이어집니다. */
export type ActivationProgress = {
  /** 1: 사용 신청, 2: 활성화 키 입력 */
  step: 1 | 2;
  dept: string;
  name: string;
  /** 신청을 QR로 저장했는지 코드로 복사했는지. 2단계 안내 문구를 고릅니다. */
  sentAs: 'qr' | 'code';
};

const ACTIVATION_START: ActivationProgress = {
  step: 1,
  dept: '',
  name: '',
  sentAs: 'qr',
};

/** 잠금 화면의 단계와 입력값 */
export function useActivationProgress() {
  const [value, setValue] = useMMKVObject<ActivationProgress>(
    KEYS.activation,
    storage,
  );

  const update = useCallback(
    (patch: Partial<ActivationProgress>) => {
      setValue(prev => ({ ...ACTIVATION_START, ...prev, ...patch }));
    },
    [setValue],
  );

  return { progress: value ?? ACTIVATION_START, update };
}

/** 즐겨찾기한 상황 id 목록 (추가한 순서) */
export function useFavorites() {
  const [value, setValue] = useMMKVObject<string[]>(KEYS.favorites, storage);
  const favorites = value ?? [];

  const isFavorite = useCallback(
    (id: string) => (value ?? []).includes(id),
    [value],
  );

  const toggleFavorite = useCallback(
    (id: string) => {
      setValue(prev => {
        const list = prev ?? [];
        return list.includes(id) ? list.filter(x => x !== id) : [...list, id];
      });
    },
    [setValue],
  );

  return { favorites, isFavorite, toggleFavorite };
}

/** 최근 본 상황 id 목록 (최근 것이 앞) */
export function useRecents() {
  const [value, setValue] = useMMKVObject<string[]>(KEYS.recents, storage);
  const recents = value ?? [];

  const addRecent = useCallback(
    (id: string) => {
      setValue(prev => {
        const list = (prev ?? []).filter(x => x !== id);
        return [id, ...list].slice(0, appConfig.recentsMax);
      });
    },
    [setValue],
  );

  return { recents, addRecent };
}
