import type { components } from '../../shared/api-types';
import { isKstMonth } from '../../shared/kst-date';
import { exitReasonLabel } from '../trials/labels';

// 순수 로직. `../api/*`(fetch·window)를 끌고 오지 않도록 공용 타입에서 직접 가져온다
export type ChurnReport = components['schemas']['ChurnReport'];
type PublicationStatus = components['schemas']['CatalogItem']['publicationStatus'];

const NO_DATA = '—';

/** 비율(0~1)을 정수 %로. 분모가 0이라 계산하지 못한 값(null)은 0%가 아니라 '—'이다 */
export function percentLabel(rate: number | null): string {
  return rate === null ? NO_DATA : `${Math.round(rate * 100)}%`;
}

/** 이 서비스와 분야 평균의 차이(%p). 어느 한쪽이라도 없으면 비교하지 않는다 */
export function deltaLabel(own: number | null, average: number | null): string {
  if (own === null || average === null) return NO_DATA;
  const diff = Math.round((own - average) * 100);
  return diff > 0 ? `+${diff}%p` : `${diff}%p`;
}

/** 마지막으로 조회한 시각(KST `HH:mm:ss`). '다시 조회'가 실제로 새로 받아 왔는지 눈으로 확인하게 한다 */
export function kstClockLabel(epochMs: number): string {
  return new Date(epochMs + 9 * 60 * 60 * 1000).toISOString().slice(11, 19);
}

export function clickRateLabel(impressions: number, clicks: number): string {
  return impressions === 0 ? NO_DATA : percentLabel(clicks / impressions);
}

export function monthLabel(month: string): string {
  return isKstMonth(month) ? `${month.slice(0, 4)}년 ${Number(month.slice(5, 7))}월` : month;
}

function shiftMonth(month: string, delta: number): string {
  const index = Number(month.slice(0, 4)) * 12 + (Number(month.slice(5, 7)) - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/**
 * 월 선택지. 막 등록한 체험의 결제 예정일은 다음 달일 수 있어 다음 달부터 11개월 전까지 최신순으로 둔다.
 */
export function monthOptions(currentMonth: string): string[] {
  return Array.from({ length: 13 }, (_, i) => shiftMonth(currentMonth, 1 - i));
}

export interface ChurnSelection {
  catalogItemId: string | null;
  month: string;
}

/** 주소의 `?item=&month=`. 월이 올바르지 않거나 없으면 이번 달이다 */
export function parseChurnSearch(search: string, currentMonth: string): ChurnSelection {
  const params = new URLSearchParams(search);
  const month = params.get('month') ?? '';
  const item = params.get('item');
  return {
    catalogItemId: item === null || item === '' ? null : item,
    month: isKstMonth(month) ? month : currentMonth,
  };
}

export function churnSearch({ catalogItemId, month }: ChurnSelection): string {
  const params = new URLSearchParams();
  if (catalogItemId !== null) params.set('item', catalogItemId);
  params.set('month', month);
  // URLSearchParams는 공백을 '+'로 쓰므로 주소에서는 %20으로 맞춘다
  return `?${params.toString().replaceAll('+', '%20')}`;
}

/** 서버는 `SUBMITTED`·`REJECTED` 항목의 리포트를 404로 거절하므로 선택지에서 뺀다 */
export function isReportableItem(status: PublicationStatus): boolean {
  return status === 'PUBLISHED' || status === 'UNPUBLISHED';
}

export interface MetricRow {
  key: string;
  label: string;
  own: string;
  average: string;
  delta: string;
}

/** SPEC §12 지표 5개. 모두 코호트 기록 수가 분모다 */
export function metricRows({ metrics, categoryAverage }: ChurnReport): MetricRow[] {
  const defs = [
    ['cancelAttemptRate', '해지 시도율'],
    ['cancelConfirmedRate', '해지 확정률'],
    ['keptRate', '계속 이용'],
    ['billedConfirmedRate', '결제 확인됨'],
    ['missedBilledRate', '결제 추정(응답 없음)'],
  ] as const;
  return defs.map(([key, label]) => ({
    key,
    label,
    own: percentLabel(metrics[key]),
    average: percentLabel(categoryAverage?.[key] ?? null),
    delta: deltaLabel(metrics[key], categoryAverage?.[key] ?? null),
  }));
}

export interface ExitReasonRow {
  reason: components['schemas']['ExitReason'];
  label: string;
  count: number;
  share: string;
  /** 막대 길이(0~100) */
  bar: number;
  averageShare: string;
  averageBar: number;
}

/** ExitReason 5종 분포. 사유 비율의 분모는 응답 수이고 분야 평균은 같은 방식으로 계산된 값이다 */
export function exitReasonRows({ metrics, categoryAverage }: ChurnReport): ExitReasonRow[] {
  return metrics.exitReasons.map(({ reason, count, share }) => {
    const averageShare =
      categoryAverage?.exitReasons.find((entry) => entry.reason === reason)?.share ?? null;
    return {
      reason,
      label: exitReasonLabel(reason),
      count,
      share: percentLabel(share),
      bar: (share ?? 0) * 100,
      averageShare: percentLabel(averageShare),
      averageBar: (averageShare ?? 0) * 100,
    };
  });
}
