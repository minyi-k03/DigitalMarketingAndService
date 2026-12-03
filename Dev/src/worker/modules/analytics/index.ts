import { getChurnSummary } from './application/get-churn-summary';
import {
  pickAlternativeMatch,
  type PickAlternativeMatchCommand,
} from './application/pick-alternative-match';
import {
  recordFeaturedEvent,
  type RecordFeaturedEventCommand,
} from './application/record-featured-event';
import type { AnalyticsDeps } from './deps';

export type { AnalyticsDeps } from './deps';
export type { PickAlternativeMatchCommand } from './application/pick-alternative-match';
export type { RecordFeaturedEventCommand } from './application/record-featured-event';
export type { ChurnSummary } from './application/get-churn-summary';
export type { ChurnMetrics } from './domain/churn-metrics';
export type { FeaturedEventType, FeaturedPlacement } from './domain/featured-event';

/** B2B Analytics & Matching 모듈의 공개 인터페이스. 다른 모듈은 이 객체로만 호출한다 */
export function createAnalyticsService(deps: AnalyticsDeps) {
  return {
    recordFeaturedEvent: (cmd: RecordFeaturedEventCommand) => recordFeaturedEvent(deps, cmd),
    pickAlternativeMatch: (cmd: PickAlternativeMatchCommand) => pickAlternativeMatch(deps, cmd),
    getChurnSummary: (catalogItemId: string, month: string) =>
      getChurnSummary(deps, catalogItemId, month),
  };
}

export type AnalyticsService = ReturnType<typeof createAnalyticsService>;
