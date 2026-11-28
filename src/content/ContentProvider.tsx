import { createContext, useContext, useState, type ReactNode } from 'react';
import { loadBundledContent } from './sources';
import type { ContentSnapshot } from './types';

const ContentContext = createContext<ContentSnapshot | null>(null);

/**
 * 콘텐츠를 앱 전체에 제공합니다.
 * 1차는 내장 콘텐츠만 씁니다. 원격 갱신(2차)이 붙으면 새 스냅샷을 여기서 바꿔 끼웁니다.
 */
export function ContentProvider({ children }: { children: ReactNode }) {
  const [snapshot] = useState<ContentSnapshot>(loadBundledContent);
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
