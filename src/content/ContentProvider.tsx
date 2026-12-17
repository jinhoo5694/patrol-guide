import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import PatrolActivation, {
  type ContentImage,
} from '../specs/NativePatrolActivation';
import type { ContentSnapshot } from './types';

const ContentContext = createContext<ContentSnapshot | null>(null);

/** 활성화한 뒤 연 콘텐츠를 앱 전체에 제공합니다 (src/activation/ActivationProvider.tsx). */
export function ContentProvider({
  snapshot,
  children,
}: {
  snapshot: ContentSnapshot;
  children: ReactNode;
}) {
  return (
    <ContentContext.Provider value={snapshot}>
      {children}
    </ContentContext.Provider>
  );
}

export function useContent(): ContentSnapshot {
  const value = useContext(ContentContext);
  if (!value) {
    throw new Error('useContent must be used inside <ContentProvider>');
  }
  return value;
}

/**
 * 콘텐츠 묶음 안의 그림 한 장. 화면에 있는 동안만 메모리에 풀어 둡니다.
 * @param name 묶음 안의 이름. 예: "assets/forms/warning/stalking.png"
 * @returns 여는 중이거나 열지 못하면 null
 */
export function useContentImage(name: string): ContentImage | null {
  const [loaded, setLoaded] = useState<{
    name: string;
    image: ContentImage;
  } | null>(null);

  useEffect(() => {
    let current = true;
    PatrolActivation?.readImage(name).then(
      image => {
        if (current) {
          setLoaded({ name, image });
        }
      },
      e => console.warn(`그림을 열지 못했습니다: ${name}`, e),
    );
    return () => {
      current = false;
    };
  }, [name]);

  return loaded?.name === name ? loaded.image : null;
}
