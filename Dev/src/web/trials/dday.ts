export type DDayUrgency = 'urgent' | 'soon' | 'normal';

/** D-Day 표기 문자열의 긴급도를 구분한다. 색만으로 구분하지 않고 글자와 함께 보조 강조에 쓴다 */
export function dDayUrgency(dDayLabel: string | null | undefined): DDayUrgency {
  if (dDayLabel === 'D-Day' || dDayLabel === 'D-0' || dDayLabel === 'D-1') return 'urgent';
  if (dDayLabel === 'D-2' || dDayLabel === 'D-3') return 'soon';
  return 'normal';
}
