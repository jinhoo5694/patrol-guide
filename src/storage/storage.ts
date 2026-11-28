import { useCallback } from 'react';
import { createMMKV, useMMKVObject } from 'react-native-mmkv';
import { appConfig } from '../config/app.config';

/** 기기 안에만 저장합니다. 기기 밖으로 보내지 않습니다 (기능 설계 5장). */
export const storage = createMMKV({ id: 'patrol-guide' });

const KEYS = {
  favorites: 'favorites.v1',
  recents: 'recents.v1',
} as const;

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
