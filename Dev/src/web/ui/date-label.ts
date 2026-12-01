const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;

/** 티켓에 쓰는 짧은 날짜 표기 `MM/DD 요일` (DESIGN-ticket §3). 형식이 아니면 받은 값을 그대로 쓴다 */
export function shortDate(kstDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(kstDate);
  if (!match) return kstDate;
  const [, y, m, d] = match;
  const weekday = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d))).getUTCDay();
  return `${m}/${d} ${WEEKDAYS[weekday] ?? ''}`.trimEnd();
}
