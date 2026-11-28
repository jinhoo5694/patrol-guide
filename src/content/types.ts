/**
 * 콘텐츠 형식은 형식 검사 스크립트와 같은 정의를 씁니다 (scripts/content/schema.ts).
 */
import type { ContentBundle } from '../../scripts/content/schema';

export type {
  Category,
  ContentBundle,
  FormRef,
  Notice,
  Situation,
  Update,
  UpdateLevel,
} from '../../scripts/content/schema';

/** dist/content/manifest.json */
export interface ContentManifest {
  schemaVersion: number;
  contentVersion: string;
  generatedAt: string;
  /** 콘텐츠 기준일 (YYYY-MM-DD) */
  baseDate: string;
  minAppVersion: string;
  files: Record<string, string>;
}

export type ContentOrigin = 'bundled' | 'remote';

export interface ContentSnapshot {
  bundle: ContentBundle;
  manifest: ContentManifest;
  origin: ContentOrigin;
  /** 원격 저장소를 마지막으로 확인한 시각 (ISO). 한 번도 확인하지 않았으면 null */
  lastCheckedAt: string | null;
}
