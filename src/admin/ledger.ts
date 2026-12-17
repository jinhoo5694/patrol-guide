import type { LedgerItem } from '../specs/NativePatrolAdmin';

const normalize = (text: string) => text.toLowerCase().replace(/[\s-]/g, '');

/** 소속, 계급·성명, 기기 번호에서 찾습니다. 띄어 쓴 낱말은 모두 들어 있어야 합니다. 최근 것부터. */
export function searchLedger(
  items: readonly LedgerItem[],
  query: string,
): LedgerItem[] {
  const words = query.split(/\s+/).map(normalize).filter(Boolean);
  return items
    .filter(item => {
      const text = [item.dept, item.name, item.deviceNumber]
        .map(normalize)
        .join('\n');
      return words.every(word => text.includes(word));
    })
    .reverse();
}

/** 대장에 있는 분기들. 최근 분기부터 */
export function ledgerQuarters(
  items: readonly LedgerItem[],
): { quarter: string; label: string }[] {
  const labels = new Map(items.map(x => [x.quarter, x.quarterLabel]));
  return [...labels]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([quarter, label]) => ({ quarter, label }));
}

/** 빈 값은 빼고 가운뎃점으로 잇습니다. 소속은 비어 있을 수 있습니다. */
export function joinParts(...parts: string[]): string {
  return parts.filter(Boolean).join(' · ');
}
