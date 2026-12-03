import type { components } from '../../../../shared/api-types';
import { isKstMonth } from '../../../../shared/kst-date';
import { DomainError } from '../../../platform/errors';
import type { TrialTrackingDeps } from '../deps';
import { aggregateOutcomeRows } from '../infra/trial-repo';

type TrialStatus = components['schemas']['TrialStatus'];
type ExitReason = components['schemas']['ExitReason'];

export interface AggregateTrialOutcomesQuery {
  catalogItemIds: string[];
  /** 리포트 기간. `YYYY-MM`이며 `BillingDate`가 이 달에 속하는 기록이 코호트다 (SPEC §12) */
  month: string;
}

/**
 * 이탈 분석용 집계 (SPEC §12, architecture §3.2 발표용 B2B). 건수만 담고 기록 ID·`userId`는 담지 않는다.
 * `VOIDED` 기록은 모든 값에서 빠지므로 `statusCounts`에도 `VOIDED` 칸이 없다.
 */
export interface TrialOutcomeAggregate {
  /** 코호트 기록 수(`VOIDED` 제외). 비율 지표의 분모다 */
  total: number;
  statusCounts: Record<Exclude<TrialStatus, 'VOIDED'>, number>;
  /** `cancelAttemptedAt`이 있는, 즉 브릿지를 거쳐 해지를 시도한 기록 수 */
  cancelAttempted: number;
  /** `ExitPoll` 응답이 있는 기록의 사유 분포 */
  exitReasons: Record<ExitReason, number>;
}

/** D1은 한 문장에 묶을 수 있는 값이 100개까지라, 항목 ID를 나눠 조회해 합친다 */
const ID_CHUNK = 50;

export const EXIT_REASONS: readonly ExitReason[] = [
  'PRICE_BURDEN',
  'LACK_OF_FEATURES',
  'COMPLEX_UX',
  'SHORT_TERM_GOAL_MET',
  'MOVED_TO_ALTERNATIVE',
];

const COUNTED_STATUSES: readonly Exclude<TrialStatus, 'VOIDED'>[] = [
  'TRACKING',
  'CANCEL_ATTEMPTED',
  'CANCELED_CONFIRMED',
  'KEPT',
  'MISSED_BILLED',
  'BILLED_CONFIRMED',
];

function emptyAggregate(): TrialOutcomeAggregate {
  return {
    total: 0,
    statusCounts: Object.fromEntries(COUNTED_STATUSES.map((s) => [s, 0])) as Record<
      Exclude<TrialStatus, 'VOIDED'>,
      number
    >,
    cancelAttempted: 0,
    exitReasons: Object.fromEntries(EXIT_REASONS.map((r) => [r, 0])) as Record<ExitReason, number>,
  };
}

export async function aggregateTrialOutcomes(
  deps: TrialTrackingDeps,
  query: AggregateTrialOutcomesQuery,
): Promise<TrialOutcomeAggregate> {
  if (!isKstMonth(query.month)) {
    throw new DomainError('VALIDATION_FAILED', '월은 2000~2099년의 YYYY-MM 형식이어야 합니다', {
      errors: [{ field: 'month', message: '2000~2099년의 YYYY-MM 형식이어야 합니다' }],
    });
  }

  const result = emptyAggregate();
  const ids = [...new Set(query.catalogItemIds)];
  for (let i = 0; i < ids.length; i += ID_CHUNK) {
    const rows = await aggregateOutcomeRows(deps.db, ids.slice(i, i + ID_CHUNK), query.month);
    for (const row of rows) {
      const count = row.count;
      result.total += count;
      result.statusCounts[row.status] += count;
      if (row.cancelAttempted) result.cancelAttempted += count;
      if (row.exitReason !== null) result.exitReasons[row.exitReason] += count;
    }
  }
  return result;
}
