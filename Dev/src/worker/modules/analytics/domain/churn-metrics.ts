import type { components } from '../../../../shared/api-types';

type ExitReason = components['schemas']['ExitReason'];

/** Trial Tracking의 `aggregateTrialOutcomes`가 돌려주는 건수. 이 모듈은 비율 계산만 맡는다 */
export interface OutcomeCounts {
  total: number;
  statusCounts: {
    CANCELED_CONFIRMED: number;
    KEPT: number;
    MISSED_BILLED: number;
    BILLED_CONFIRMED: number;
  };
  cancelAttempted: number;
  exitReasons: Record<ExitReason, number>;
}

export interface ChurnMetrics {
  /** 코호트 기록 수(`VOIDED` 제외). 비율 지표의 분모 */
  total: number;
  /** `cancelAttemptedAt`이 있는 기록의 비율. 분모가 0이면 `null` */
  cancelAttemptRate: number | null;
  cancelConfirmedRate: number | null;
  keptRate: number | null;
  billedConfirmedRate: number | null;
  missedBilledRate: number | null;
  /** `ExitPoll` 응답 수. 사유 비율(`share`)의 분모 */
  responseCount: number;
  exitReasons: { reason: ExitReason; count: number; share: number | null }[];
}

const ratio = (count: number, whole: number): number | null => (whole === 0 ? null : count / whole);

/** 집계 건수를 SPEC §12의 비율 지표로 바꾼다. 분모가 0이면 0%가 아니라 `null`(데이터 없음)이다 */
export function toChurnMetrics(
  counts: OutcomeCounts,
  reasonOrder: readonly ExitReason[],
): ChurnMetrics {
  const responseCount = reasonOrder.reduce((sum, reason) => sum + counts.exitReasons[reason], 0);
  return {
    total: counts.total,
    cancelAttemptRate: ratio(counts.cancelAttempted, counts.total),
    cancelConfirmedRate: ratio(counts.statusCounts.CANCELED_CONFIRMED, counts.total),
    keptRate: ratio(counts.statusCounts.KEPT, counts.total),
    billedConfirmedRate: ratio(counts.statusCounts.BILLED_CONFIRMED, counts.total),
    missedBilledRate: ratio(counts.statusCounts.MISSED_BILLED, counts.total),
    responseCount,
    exitReasons: reasonOrder.map((reason) => ({
      reason,
      count: counts.exitReasons[reason],
      share: ratio(counts.exitReasons[reason], responseCount),
    })),
  };
}
