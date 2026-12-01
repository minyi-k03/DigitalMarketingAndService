import { daysBetween, type KstDate } from '../../shared/kst-date';

type RailInput = {
  startDate: string;
  safeEndDate: string;
  billingDate: string;
  today: string;
};

/**
 * 체험 상세의 시간 레일. 시작일을 0%, 결제 예정일을 100%로 두고
 * 오늘과 안전 만료일의 위치를 돌려준다 (DESIGN-ticket §7 시간 레일).
 */
export function railMarks({ startDate, safeEndDate, billingDate, today }: RailInput): {
  todayPct: number;
  safePct: number;
} {
  const start = startDate as KstDate;
  const total = daysBetween(start, billingDate as KstDate);
  if (total <= 0) return { todayPct: 100, safePct: 100 };
  const pct = (date: string) =>
    Math.min(100, Math.max(0, (daysBetween(start, date as KstDate) / total) * 100));
  return { todayPct: pct(today), safePct: pct(safeEndDate) };
}
