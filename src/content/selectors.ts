import { appConfig } from '../config/app.config';
import type { Category, ContentBundle, Situation, Update } from './types';

/** 오늘 날짜 (한국 시간, YYYY-MM-DD) */
export function todayKST(now: Date = new Date()): string {
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

/** 2026-11-27 → 2026.11.27 */
export function formatDate(date: string): string {
  return date.replace(/-/g, '.');
}

export interface SituationRef {
  situation: Situation;
  category: Category;
}

/** 상황이 하나 이상 있는 카테고리만, order 순으로 (기능 설계 9장) */
export function visibleCategories(bundle: ContentBundle): Category[] {
  return bundle.categories
    .filter(c => c.situations.length > 0)
    .sort((a, b) => a.order - b.order);
}

export function findCategory(
  bundle: ContentBundle,
  categoryId: string,
): Category | undefined {
  return bundle.categories.find(c => c.id === categoryId);
}

export function findSituation(
  bundle: ContentBundle,
  situationId: string,
): SituationRef | undefined {
  for (const category of bundle.categories) {
    const situation = category.situations.find(s => s.id === situationId);
    if (situation) {
      return { situation, category };
    }
  }
  return undefined;
}

/** id 목록을 실제 상황으로 바꿉니다. 없어진 상황은 조용히 뺍니다 (기능 설계 5장). */
export function resolveSituations(
  bundle: ContentBundle,
  ids: string[],
): SituationRef[] {
  return ids
    .map(id => findSituation(bundle, id))
    .filter((ref): ref is SituationRef => ref !== undefined);
}

function levelPriority(level: string): number {
  return (
    appConfig.updateLevels.find(l => l.key === level)?.priority ??
    Number.MAX_SAFE_INTEGER
  );
}

/** 만료되지 않은 소식 */
export function isActiveUpdate(update: Update, today = todayKST()): boolean {
  return update.expires === null || update.expires >= today;
}

/** 홈·소식 목록용: 만료 안 된 소식, 중요도 높은 순 → 시행일 최신 순 */
export function activeUpdates(
  bundle: ContentBundle,
  today = todayKST(),
): Update[] {
  return bundle.updates
    .filter(u => isActiveUpdate(u, today))
    .sort(
      (a, b) =>
        levelPriority(a.level) - levelPriority(b.level) ||
        b.effective.localeCompare(a.effective),
    );
}

/** 상황에 걸린 (만료 안 된) 소식. 변경됨 표시에 씁니다 (기능 설계 3.3). */
export function updatesForSituation(
  bundle: ContentBundle,
  situation: Situation,
  today = todayKST(),
): Update[] {
  return activeUpdates(bundle, today).filter(u =>
    u.related.includes(situation.path),
  );
}

export function hasChanges(
  bundle: ContentBundle,
  situation: Situation,
  today = todayKST(),
): boolean {
  return updatesForSituation(bundle, situation, today).length > 0;
}

/** 마지막 확인 후 지난 일수. 한 번도 확인하지 않았으면 null */
export function daysSince(iso: string | null, now = new Date()): number | null {
  if (!iso) {
    return null;
  }
  return Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000);
}
