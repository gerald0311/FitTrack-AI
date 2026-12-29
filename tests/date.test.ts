import { describe, expect, it } from 'vitest';
import { addDays, daysInRange, endOfMonth, isISODate, startOfWeek, todayISO, nowTime } from '../src/utils/date';

describe('date utils (Asia/Kuala_Lumpur)', () => {
  it('uses Malaysia time for today', () => {
    // 2026-03-01 17:30 UTC == 2026-03-02 01:30 in Kuala Lumpur (UTC+8)
    const d = new Date('2026-03-01T17:30:00Z');
    expect(todayISO(d)).toBe('2026-03-02');
    expect(nowTime(d)).toBe('01:30');
  });
  it('does calendar arithmetic across month/year/leap boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(endOfMonth('2026-02-10')).toBe('2026-02-28');
    expect(daysInRange('2026-01-30', '2026-02-02')).toEqual(['2026-01-30', '2026-01-31', '2026-02-01', '2026-02-02']);
  });
  it('weeks start on Monday', () => {
    expect(startOfWeek('2026-12-29')).toBe('2026-12-28'); // Tue → Mon
    expect(startOfWeek('2027-01-03')).toBe('2026-12-28'); // Sun → Mon
  });
  it('validates dates', () => {
    expect(isISODate('2026-02-30')).toBe(false);
    expect(isISODate('2026-2-3')).toBe(false);
    expect(isISODate('2026-02-28')).toBe(true);
  });
});
