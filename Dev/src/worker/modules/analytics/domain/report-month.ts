import { isKstMonth, kstAt, parseKstDate, type UtcInstant } from '../../../../shared/kst-date';
import { DomainError } from '../../../platform/errors';

/** 리포트 월(`YYYY-MM`, KST)의 시작(포함)과 다음 달 시작(미포함)을 UTC 시각으로 돌려준다 */
export function monthRange(month: string): { start: UtcInstant; end: UtcInstant } {
  if (!isKstMonth(month)) {
    throw new DomainError('VALIDATION_FAILED', '월은 2000~2099년의 YYYY-MM 형식이어야 합니다', {
      errors: [{ field: 'month', message: '2000~2099년의 YYYY-MM 형식이어야 합니다' }],
    });
  }
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  const [nextYear, nextMonth] = monthNumber === 12 ? [year + 1, 1] : [year, monthNumber + 1];
  const first = (y: number, m: number) => parseKstDate(`${y}-${String(m).padStart(2, '0')}-01`);
  return {
    start: kstAt(first(year, monthNumber), '00:00'),
    end: kstAt(first(nextYear, nextMonth), '00:00'),
  };
}
