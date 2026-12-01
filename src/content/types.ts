/**
 * 콘텐츠 형식은 형식 검사 스크립트와 같은 정의를 씁니다 (scripts/content/schema.ts).
 */
import type { ContentBundle } from '../../scripts/content/schema';

export type {
  CompareCell,
  CompareTable,
  ContentBundle,
  Crime,
  DeadlineKey,
  DeadlineTexts,
  Diagnosis,
  DocRef,
  Domain,
  Form,
  FormRow,
  Holiday,
  HolidayYear,
  Law,
  LawBadge,
  Principle,
  Rights,
  TabLabel,
  Track,
  TrackKey,
} from '../../scripts/content/schema';

/** dist/content/manifest.json */
export interface ContentManifest {
  schemaVersion: number;
  contentVersion: string;
  generatedAt: string;
  /** 법령 기준 (예: "2026.11") */
  baseDate: string;
  minAppVersion: string;
  files: Record<string, string>;
}

export type ContentOrigin = 'bundled' | 'remote';

export interface ContentSnapshot {
  bundle: ContentBundle;
  manifest: ContentManifest;
  origin: ContentOrigin;
  /** 원격 저장소를 마지막으로 확인한 시각 (ISO). 원격 갱신은 꺼져 있어 항상 null */
  lastCheckedAt: string | null;
}
