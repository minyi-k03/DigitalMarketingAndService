import { describe, expect, it } from 'vitest';
import { shortDate } from '../../src/web/ui/date-label';

describe('티켓 날짜 표기 MM/DD 요일 [T27][T26]', () => {
  it('월/일을 두 자리로 쓰고 요일을 붙인다', () => {
    expect(shortDate('2026-12-03')).toBe('12/03 목');
    expect(shortDate('2026-11-20')).toBe('11/20 금');
  });

  it('연말·연초와 윤년 2월 29일도 요일이 맞다', () => {
    expect(shortDate('2026-12-31')).toBe('12/31 목');
    expect(shortDate('2027-01-01')).toBe('01/01 금');
    expect(shortDate('2028-02-29')).toBe('02/29 화');
  });

  it('형식이 아닌 값은 그대로 돌려준다', () => {
    expect(shortDate('잘못된 값')).toBe('잘못된 값');
  });
});
