import type { ContentBundle, ContentManifest, ContentSnapshot } from './types';

/**
 * 앱에 내장된 콘텐츠.
 * dist/content/ 는 `npm run content`가 만듭니다. npm install / start / android / test 전에
 * 자동으로 실행되고, 안드로이드 빌드(preBuild)에서도 실행됩니다.
 */
const bundledContent: ContentBundle = require('../../dist/content/content.json');
const bundledManifest: ContentManifest = require('../../dist/content/manifest.json');

export function loadBundledContent(): ContentSnapshot {
  return {
    bundle: bundledContent,
    manifest: bundledManifest,
    origin: 'bundled',
    lastCheckedAt: null,
  };
}

/**
 * 원격 갱신 (2차). 기능 설계 6장 동작을 여기에 구현합니다.
 * - 온라인일 때만 manifest를 받아 contentVersion을 비교
 * - minAppVersion이 앱보다 높으면 받지 않고 업데이트 안내
 * - 받은 파일의 sha256을 확인한 뒤 기기에 저장하고, 다음 화면 이동부터 적용
 */
export interface RemoteContentUpdater {
  /** 새 콘텐츠가 있으면 받아서 반환, 없거나 실패하면 null */
  check(current: ContentSnapshot): Promise<RemoteCheckResult>;
}

export type RemoteCheckResult =
  | { kind: 'updated'; snapshot: ContentSnapshot }
  | { kind: 'upToDate'; checkedAt: string }
  | { kind: 'appUpdateRequired' }
  | { kind: 'skipped'; reason: 'offline' | 'notConfigured' | 'error' };

/** 원격 저장소 주소가 정해지기 전까지 쓰는 자리 표시 구현 */
export const noopRemoteUpdater: RemoteContentUpdater = {
  async check() {
    return { kind: 'skipped', reason: 'notConfigured' };
  },
};
