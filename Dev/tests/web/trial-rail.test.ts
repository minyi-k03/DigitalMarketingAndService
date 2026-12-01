import { describe, expect, it } from 'vitest';
import { railMarks } from '../../src/web/trials/rail';

describe('체험 상세 시간 레일 위치 [T27]', () => {
  const base = { startDate: '2026-11-20', safeEndDate: '2026-12-03', billingDate: '2026-12-04' };

  it('시작일 0%, 결제 예정일 100% 사이에 오늘과 안전 만료일을 놓는다', () => {
    // 14일 중 11일 경과, 안전 만료일은 13일째
    const marks = railMarks({ ...base, today: '2026-12-01' });
    expect(marks.todayPct).toBeCloseTo((11 / 14) * 100);
    expect(marks.safePct).toBeCloseTo((13 / 14) * 100);
  });

  it('오늘이 범위 밖이면 0%~100%로 자른다', () => {
    expect(railMarks({ ...base, today: '2026-11-01' }).todayPct).toBe(0);
    expect(railMarks({ ...base, today: '2026-12-20' }).todayPct).toBe(100);
  });

  it('안전 만료일과 결제 예정일이 같으면(국내 항목) 안전 구간은 100%에서 끝난다', () => {
    const marks = railMarks({
      startDate: '2026-11-20',
      safeEndDate: '2026-12-04',
      billingDate: '2026-12-04',
      today: '2026-11-20',
    });
    expect(marks.safePct).toBe(100);
    expect(marks.todayPct).toBe(0);
  });

  it('시작일과 결제 예정일이 같아도 0으로 나누지 않는다', () => {
    const marks = railMarks({
      startDate: '2026-12-01',
      safeEndDate: '2026-12-01',
      billingDate: '2026-12-01',
      today: '2026-12-01',
    });
    expect(marks).toEqual({ todayPct: 100, safePct: 100 });
  });
});
