import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import BootSplash from 'react-native-bootsplash';

interface SplashState {
  /** 스플래시가 완전히 사라졌는지 */
  hidden: boolean;
  /** 첫 화면이 그려진 뒤 한 번 부릅니다. 여러 번 불러도 한 번만 동작합니다. */
  hide: () => void;
}

const SplashContext = createContext<SplashState>({
  hidden: true,
  hide: () => {},
});

/**
 * 스플래시는 첫 화면(홈)이 실제로 그려진 뒤에 숨깁니다.
 * 앱 시작 직후 바로 숨기면 화면이 그려지기 전 빈 화면이 잠깐 보이기 때문입니다.
 */
export function SplashProvider({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState(false);
  const requested = useRef(false);

  const hide = useCallback(() => {
    if (requested.current) {
      return;
    }
    requested.current = true;
    // 레이아웃 직후 한 프레임 기다려 실제로 화면에 그려진 다음 숨깁니다.
    requestAnimationFrame(() => {
      BootSplash.hide({ fade: true }).finally(() => setHidden(true));
    });
  }, []);

  return (
    <SplashContext.Provider value={{ hidden, hide }}>
      {children}
    </SplashContext.Provider>
  );
}

export function useSplash(): SplashState {
  return useContext(SplashContext);
}
