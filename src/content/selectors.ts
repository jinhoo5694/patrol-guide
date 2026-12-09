import type { Amendment, ContentBundle, Crime, Domain, Form } from './types';

export interface CrimeRef {
  crime: Crime;
  domain: Domain;
}

export function findDomain(
  bundle: ContentBundle,
  domainId: string,
): Domain | undefined {
  return bundle.domains.find(d => d.id === domainId);
}

export function findCrime(
  bundle: ContentBundle,
  crimeId: string,
): CrimeRef | undefined {
  for (const domain of bundle.domains) {
    const crime = domain.crimes.find(c => c.id === crimeId);
    if (crime) {
      return { crime, domain };
    }
  }
  return undefined;
}

export function findForm(
  bundle: ContentBundle,
  formId: string,
): Form | undefined {
  return bundle.forms.find(f => f.id === formId);
}

/** "**핵심 유의:** ..." 에서 앞의 "핵심 유의:" 표시를 뗀 본문 */
export function alertBody(alert: string): string {
  return alert.replace(/^\*\*핵심 유의:\*\*\s*/, '');
}

export function findAmendment(
  bundle: ContentBundle,
  amendmentId: string,
): Amendment | undefined {
  for (const domain of bundle.domains) {
    const a = domain.amendments.find(x => x.id === amendmentId);
    if (a) {
      return a;
    }
  }
  return undefined;
}

/** 마크다운 본문에서 표·목록·상자 기호를 뗀 평문 (검색용) */
function markdownText(md: string): string {
  return md
    .replace(/^\|?[\s|:-]*-{3}[\s|:-]*$/gm, '')
    .replace(/^[\s>]*(#{1,6}\s|[-*]\s|\d+\.\s)?/gm, '')
    .replace(/[*|\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 굵게 표시(**)를 뗀 평문 */
export function plain(text: string): string {
  return text.replace(/\*\*/g, '');
}

// ───────────────────────── 검색 ─────────────────────────

export type SearchTarget =
  | { kind: 'crime'; crimeId: string; tab: 'unfiled' | 'laws' }
  | { kind: 'amendment'; amendmentId: string }
  | { kind: 'form'; formId: string }
  | { kind: 'tool'; tool: 'Compare' | 'Shelter' | 'TypeDocs' | 'AllForms' };

export interface SearchItem {
  title: string;
  meta: string;
  tag: string;
  target: SearchTarget;
}

/** 검색 대상 목록 (기기 안에서만 검색) */
export function buildSearchIndex(
  bundle: ContentBundle,
  toolItems: SearchItem[],
  amendmentTag: string,
): SearchItem[] {
  const items: SearchItem[] = [];
  for (const domain of bundle.domains) {
    for (const c of domain.crimes) {
      items.push({
        title: c.title,
        meta: plain(alertBody(c.alert)),
        tag: '유형',
        target: { kind: 'crime', crimeId: c.id, tab: 'unfiled' },
      });
      for (const l of c.laws) {
        items.push({
          title: l.name,
          meta: `${l.statute} · ${l.badgeText} · ${l.tip}`,
          tag: c.name,
          target: { kind: 'crime', crimeId: c.id, tab: 'laws' },
        });
      }
    }
    for (const a of domain.amendments) {
      items.push({
        title: a.title,
        meta: `${a.summary} · ${markdownText(a.body)}`,
        tag: amendmentTag,
        target: { kind: 'amendment', amendmentId: a.id },
      });
    }
  }
  for (const f of bundle.forms) {
    items.push({
      title: f.title,
      meta: [f.category, f.subtitle].filter(Boolean).join(' · '),
      tag: '서류',
      target: { kind: 'form', formId: f.id },
    });
  }
  return [...items, ...toolItems];
}

const squash = (s: string) => s.toLowerCase().replace(/\s+/g, '');

/** 띄어쓰기를 무시한 부분 일치. 제목에서 맞은 것을 앞에 둡니다. */
export function search(index: SearchItem[], query: string): SearchItem[] {
  const q = squash(query);
  if (!q) {
    return [];
  }
  const inTitle: SearchItem[] = [];
  const inMeta: SearchItem[] = [];
  for (const item of index) {
    if (squash(item.title).includes(q)) {
      inTitle.push(item);
    } else if (squash(item.meta).includes(q)) {
      inMeta.push(item);
    }
  }
  return [...inTitle, ...inMeta];
}
