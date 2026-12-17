import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import PatrolAdmin, {
  type AdminState,
  type Spec,
} from '../specs/NativePatrolAdmin';

/** 앱을 벗어난 지 이만큼 지나면 다시 비밀번호를 묻습니다. 메신저를 잠깐 다녀오는 동안은 열어 둡니다. */
const LOCK_AFTER_MS = 5 * 60 * 1000;

interface AdminValue {
  /** 읽기 전에는 null */
  state: AdminState | null;
  setState: (state: AdminState) => void;
  refresh: () => Promise<void>;
}

const AdminContext = createContext<AdminValue>({
  state: null,
  setState: () => {},
  refresh: async () => {},
});

/** 네이티브 모듈. 없으면 오류를 던져 화면의 공통 오류 처리로 넘깁니다. */
export function admin(): Spec {
  if (!PatrolAdmin) {
    throw new Error('PatrolAdmin');
  }
  return PatrolAdmin;
}

export function AdminProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AdminState | null>(null);
  const leftAt = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    setState(await admin().getState());
  }, []);

  useEffect(() => {
    refresh().catch(() => {});
    const subscription = AppState.addEventListener('change', async next => {
      if (next === 'background') {
        leftAt.current = Date.now();
        return;
      }
      if (next !== 'active' || leftAt.current === null) {
        return;
      }
      const away = Date.now() - leftAt.current;
      leftAt.current = null;
      // 시계를 뒤로 돌린 경우(음수)에도 잠급니다.
      if (away >= LOCK_AFTER_MS || away < 0) {
        setState(await admin().lock());
      }
    });
    return () => subscription.remove();
  }, [refresh]);

  const value = useMemo(() => ({ state, setState, refresh }), [state, refresh]);
  return (
    <AdminContext.Provider value={value}>{children}</AdminContext.Provider>
  );
}

export function useAdmin(): AdminValue {
  return useContext(AdminContext);
}
