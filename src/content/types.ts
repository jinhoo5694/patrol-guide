/**
 * 콘텐츠 형식은 형식 검사 스크립트와 같은 정의를 씁니다 (scripts/content/schema.ts).
 */
import type { ContentBundle } from '../../scripts/content/schema';

export type {
  Amendment,
  CompareCell,
  CompareTable,
  ContentBundle,
  Crime,
  Diagnosis,
  DocRef,
  Domain,
  Form,
  FormExample,
  FormRow,
  Intro,
  Law,
  LawBadge,
  Principle,
  Shelter,
  TabLabel,
  Track,
  TrackKey,
  TypeDocs,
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

export interface ContentSnapshot {
  bundle: ContentBundle;
  manifest: ContentManifest;
}
