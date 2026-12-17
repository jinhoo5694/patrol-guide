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
import { ContentProvider } from '../content/ContentProvider';
import { loadContent } from '../content/sources';
import type { ContentSnapshot } from '../content/types';
import { ActivationScreen } from '../screens/ActivationScreen';
import PatrolActivation, {
  type ActivationInfo,
} from '../specs/NativePatrolActivation';
import { errorCode } from './errors';

/** 앱이 잠긴 이유 */
export type LockReason =
  | 'NOT_ACTIVATED'
  | 'EXPIRED'
  | 'CLOCK_BACK'
  /** 상태나 콘텐츠를 읽지 못함 */
  | 'FAILED';

type Gate =
  | { phase: 'loading' }
  | { phase: 'locked'; reason: LockReason }
  | { phase: 'open'; daysLeft: number; content: ContentSnapshot };

interface ActivationValue {
  info: ActivationInfo | null;
  /** 만료일까지 남은 날 수. 잠겨 있으면 null */
  daysLeft: number | null;
}

const ActivationContext = createContext<ActivationValue>({
  info: null,
  daysLeft: null,
});

/** 켜 둔 채로 만료 시각이 지나도 잠기도록 이 간격으로 다시 확인합니다. */
const CHECK_INTERVAL_MS = 60 * 1000;

const LOCK_REASONS: readonly string[] = [
  'NOT_ACTIVATED',
  'EXPIRED',
  'CLOCK_BACK',
];

function lockReason(state: string | undefined): LockReason {
  return state && LOCK_REASONS.includes(state)
    ? (state as LockReason)
    : 'FAILED';
}

/**
 * 앱 잠금 (docs/07-activation.md 4-5, 5장).
 * 활성화 상태일 때만 콘텐츠를 열어 children을 그리고, 아니면 잠금 화면만 그립니다.
 */
export function ActivationProvider({ children }: { children: ReactNode }) {
  const [gate, setGate] = useState<Gate>({ phase: 'loading' });
  const [info, setInfo] = useState<ActivationInfo | null>(null);
  const content = useRef<ContentSnapshot | null>(null);

  const refresh = useCallback(async () => {
    const lock = (reason: LockReason) => {
      content.current = null;
      setGate(prev =>
        prev.phase === 'locked' && prev.reason === reason
          ? prev
          : { phase: 'locked', reason },
      );
    };
    if (!PatrolActivation) {
      lock('FAILED');
      return;
    }
    try {
      const { state, daysLeft } = await PatrolActivation.getStatus();
      if (state !== 'ACTIVE') {
        lock(lockReason(state));
        return;
      }
      const snapshot = content.current ?? (await loadContent(PatrolActivation));
      content.current = snapshot;
      setGate(prev =>
        prev.phase === 'open' &&
        prev.daysLeft === daysLeft &&
        prev.content === snapshot
          ? prev
          : { phase: 'open', daysLeft, content: snapshot },
      );
    } catch (e) {
      lock(lockReason(errorCode(e)));
    }
  }, []);

  useEffect(() => {
    PatrolActivation?.getInfo().then(setInfo, () => {});
    refresh();
    const timer = setInterval(refresh, CHECK_INTERVAL_MS);
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        refresh();
      }
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [refresh]);

  const daysLeft = gate.phase === 'open' ? gate.daysLeft : null;
  const value = useMemo(() => ({ info, daysLeft }), [info, daysLeft]);

  return (
    <ActivationContext.Provider value={value}>
      {gate.phase === 'locked' ? (
        <ActivationScreen reason={gate.reason} onActivated={refresh} />
      ) : null}
      {gate.phase === 'open' ? (
        <ContentProvider snapshot={gate.content}>{children}</ContentProvider>
      ) : null}
    </ActivationContext.Provider>
  );
}

export function useActivation(): ActivationValue {
  return useContext(ActivationContext);
}
