import type { HolidayYear } from '../src/content/types';
import {
  computeDeadlines,
  formatKstDateTime,
  kstDateKey,
} from '../src/tools/deadline';

const config = {
  approvalHours: 48,
  childSeparationHours: 72,
  childExtensionMaxHours: 48,
};

const holidays: HolidayYear[] = [
  {
    year: 2026,
    updated: '2026-12-01',
    days: [
      { date: '2026-09-24', name: '추석 연휴' },
      { date: '2026-09-25', name: '추석' },
      { date: '2026-09-26', name: '추석 연휴' },
      { date: '2026-12-25', name: '기독탄신일' },
    ],
  },
  { year: 2027, updated: '2026-12-01', days: [] },
];

/** 한국 시간으로 시각 만들기 */
const kst = (s: string) => new Date(`${s}+09:00`);

describe('기한 계산', () => {
  test('48시간·72시간 마감', () => {
    const r = computeDeadlines(kst('2026-11-30T09:00'), holidays, config);
    expect(formatKstDateTime(r.approval)).toBe('2026. 12. 02.(수) 09:00');
    expect(formatKstDateTime(r.childSeparation)).toBe(
      '2026. 12. 03.(목) 09:00',
    );
  });

  test('평일만 걸치면 연장 대상이 아니다 (월 09:00 → 목 09:00)', () => {
    const r = computeDeadlines(kst('2026-11-30T09:00'), holidays, config);
    expect(r.extension).toEqual({ kind: 'notApplicable' });
  });

  test('토·일이 포함되면 최대 48시간 연장 (목 09:00 → 120시간 뒤 화 09:00)', () => {
    const r = computeDeadlines(kst('2026-12-03T09:00'), holidays, config);
    expect(r.extension.kind).toBe('available');
    if (r.extension.kind === 'available') {
      expect(formatKstDateTime(r.extension.deadline)).toBe(
        '2026. 12. 08.(화) 09:00',
      );
      expect(r.extension.days).toEqual([
        { date: '2026-12-05', name: '토요일' },
        { date: '2026-12-06', name: '일요일' },
      ]);
    }
  });

  test('평일 공휴일이 포함되면 연장 대상 (추석 연휴)', () => {
    const r = computeDeadlines(kst('2026-09-21T10:00'), holidays, config);
    expect(r.extension.kind).toBe('available');
    if (r.extension.kind === 'available') {
      expect(r.extension.days).toEqual([
        { date: '2026-09-24', name: '추석 연휴' },
      ]);
    }
  });

  test('72시간 마감이 정확히 자정이면 그다음 날은 포함하지 않는다', () => {
    // 수 00:00 → 토 00:00. 토요일은 걸친 시간이 없으므로 제외
    const r = computeDeadlines(kst('2026-12-02T00:00'), holidays, config);
    expect(r.extension).toEqual({ kind: 'notApplicable' });
    // 1분만 걸쳐도 포함
    const r2 = computeDeadlines(kst('2026-12-02T00:01'), holidays, config);
    expect(r2.extension.kind).toBe('available');
  });

  test('공휴일 표가 없는 연도가 걸치면 연장을 계산하지 않는다', () => {
    const r = computeDeadlines(kst('2027-12-30T10:00'), holidays, config);
    expect(r.extension).toEqual({
      kind: 'noHolidayData',
      missingYears: [2028],
    });
    // 48·72시간 마감은 그대로 계산
    expect(kstDateKey(r.approval)).toBe('2028-01-01');
  });

  test('공휴일과 토요일이 겹치면 공휴일 이름으로 한 번만 센다', () => {
    // 금 12:00 → 월 12:00 : 금(추석)·토(추석 연휴)·일 / 월요일은 평일
    const r = computeDeadlines(kst('2026-09-25T12:00'), holidays, config);
    if (r.extension.kind !== 'available') {
      throw new Error('expected available');
    }
    expect(r.extension.days.map(d => d.date)).toEqual([
      '2026-09-25',
      '2026-09-26',
      '2026-09-27',
    ]);
    expect(r.extension.days[1]).toEqual({
      date: '2026-09-26',
      name: '추석 연휴',
    });
  });
});
