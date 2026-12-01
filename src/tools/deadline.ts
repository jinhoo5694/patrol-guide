/**
 * 기한 계산 (docs/05-direction-v2.md 6장). 계산 규칙은 이 파일에만 둡니다.
 *
 * 규칙 해석 (형에게 확인 예정):
 * - 48시간 마감 = 조치 시각 + 48시간
 * - 72시간 마감 = 조치 시각 + 72시간
 * - 연장: 형의 문구 "72시간에 토요일·공휴일이 포함되면 48시간 범위에서 연장"을 다음처럼 계산합니다.
 *   · "72시간에 포함" = 조치 시각부터 72시간 마감 직전까지 걸친 날짜(한국 시간) 중 하나라도
 *     토요일·일요일·공휴일 표에 있는 날이면 포함으로 봅니다. 걸친 시간이 1분이라도 포함입니다.
 *     72시간 마감 시각이 정확히 자정이면 그다음 날은 걸친 것으로 보지 않습니다.
 *   · 일요일은 「관공서의 공휴일에 관한 규정」상 공휴일이라 포함합니다.
 *   · 연장은 "최대" 48시간이므로, 화면에는 가장 늦은 마감(72 + 48 = 120시간)을 보여 줍니다.
 *     겹친 휴일 시간만큼만 늘리는 식으로 줄여 계산하지 않습니다.
 * - 걸친 날짜 중 공휴일 표가 없는 연도가 있으면 연장 여부를 계산하지 않습니다.
 */
import type { HolidayYear } from '../content/types';

export interface DeadlineConfig {
  /** 긴급임시조치·긴급응급조치 사후 승인 청구 */
  approvalHours: number;
  /** 아동학대 응급조치 분리 보호 */
  childSeparationHours: number;
  /** 토요일·공휴일이 포함될 때 연장할 수 있는 최대 시간 */
  childExtensionMaxHours: number;
}

export interface NonWorkingDay {
  date: string;
  /** 토요일 / 일요일 / 공휴일 이름 */
  name: string;
}

export type ExtensionResult =
  | { kind: 'available'; deadline: Date; days: NonWorkingDay[] }
  | { kind: 'notApplicable' }
  | { kind: 'noHolidayData'; missingYears: number[] };

export interface DeadlineResult {
  approval: Date;
  childSeparation: Date;
  extension: ExtensionResult;
}

const HOUR = 60 * 60 * 1000;
const KST_OFFSET = 9 * HOUR;

export function addHours(d: Date, hours: number): Date {
  return new Date(d.getTime() + hours * HOUR);
}

/** 한국 시간 기준 날짜 (YYYY-MM-DD) */
export function kstDateKey(d: Date): string {
  return new Date(d.getTime() + KST_OFFSET).toISOString().slice(0, 10);
}

/** 한국 시간 기준 요일 (0 = 일요일) */
export function kstWeekday(d: Date): number {
  return new Date(d.getTime() + KST_OFFSET).getUTCDay();
}

/** 한국 시간 자정 기준으로 [start, end) 구간에 걸친 날짜들 */
export function kstDatesBetween(start: Date, end: Date): Date[] {
  const out: Date[] = [];
  const firstKey = kstDateKey(start);
  // 한국 시간 그날 0시
  let day = new Date(Date.parse(`${firstKey}T00:00:00Z`) - KST_OFFSET);
  while (day.getTime() < end.getTime()) {
    out.push(day);
    day = new Date(day.getTime() + 24 * HOUR);
  }
  return out;
}

export function computeDeadlines(
  start: Date,
  holidays: HolidayYear[],
  config: DeadlineConfig,
): DeadlineResult {
  const approval = addHours(start, config.approvalHours);
  const childSeparation = addHours(start, config.childSeparationHours);

  const days = kstDatesBetween(start, childSeparation);
  const byYear = new Map(holidays.map(h => [h.year, h]));
  const missingYears = [
    ...new Set(days.map(d => Number(kstDateKey(d).slice(0, 4)))),
  ].filter(y => !byYear.has(y));
  if (missingYears.length > 0) {
    return {
      approval,
      childSeparation,
      extension: { kind: 'noHolidayData', missingYears },
    };
  }

  const nonWorking: NonWorkingDay[] = [];
  for (const d of days) {
    const key = kstDateKey(d);
    const holiday = byYear
      .get(Number(key.slice(0, 4)))!
      .days.find(h => h.date === key);
    const weekday = kstWeekday(d);
    if (holiday) {
      nonWorking.push({ date: key, name: holiday.name });
    } else if (weekday === 6) {
      nonWorking.push({ date: key, name: '토요일' });
    } else if (weekday === 0) {
      nonWorking.push({ date: key, name: '일요일' });
    }
  }

  return {
    approval,
    childSeparation,
    extension:
      nonWorking.length > 0
        ? {
            kind: 'available',
            deadline: addHours(childSeparation, config.childExtensionMaxHours),
            days: nonWorking,
          }
        : { kind: 'notApplicable' },
  };
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 2026. 12. 01.(화) 09:00 */
export function formatKstDateTime(d: Date): string {
  const k = new Date(d.getTime() + KST_OFFSET);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${k.getUTCFullYear()}. ${p(k.getUTCMonth() + 1)}. ${p(
    k.getUTCDate(),
  )}.(${WEEKDAYS[k.getUTCDay()]}) ${p(k.getUTCHours())}:${p(
    k.getUTCMinutes(),
  )}`;
}

/** 12.05.(토) */
export function formatKstShortDate(key: string): string {
  const d = new Date(`${key}T00:00:00Z`);
  return `${key.slice(5, 7)}.${key.slice(8, 10)}.(${WEEKDAYS[d.getUTCDay()]})`;
}
