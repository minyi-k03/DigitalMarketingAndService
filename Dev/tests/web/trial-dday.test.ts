import { describe, expect, it } from 'vitest';
import { dDayUrgency } from '../../src/web/trials/dday';

describe('D-Day 긴급도 판정 [T27][S41]', () => {
  it('D-Day·D-0·D-1은 urgent로 분류한다', () => {
    expect(dDayUrgency('D-Day')).toBe('urgent');
    expect(dDayUrgency('D-0')).toBe('urgent');
    expect(dDayUrgency('D-1')).toBe('urgent');
  });

  it('D-2·D-3은 soon으로 분류한다', () => {
    expect(dDayUrgency('D-2')).toBe('soon');
    expect(dDayUrgency('D-3')).toBe('soon');
  });

  it('D-4 이상과 경과 표기·빈 값은 normal로 분류한다', () => {
    expect(dDayUrgency('D-4')).toBe('normal');
    expect(dDayUrgency('D-14')).toBe('normal');
    expect(dDayUrgency('D+1')).toBe('normal');
    expect(dDayUrgency(null)).toBe('normal');
    expect(dDayUrgency(undefined)).toBe('normal');
  });
});
