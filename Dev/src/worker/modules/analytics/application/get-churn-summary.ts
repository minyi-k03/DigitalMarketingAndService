import type { components } from '../../../../shared/api-types';
import { EXIT_REASONS } from '../../trial-tracking';
import type { AnalyticsDeps } from '../deps';
import { toChurnMetrics, type ChurnMetrics } from '../domain/churn-metrics';
import { monthRange } from '../domain/report-month';
import { countFeaturedEvents } from '../infra/featured-event-repo';

type ServiceCategory = components['schemas']['ServiceCategory'];

export interface ChurnSummary {
  catalogItemId: string;
  itemName: string;
  serviceCategory: ServiceCategory;
  /** `YYYY-MM`. `BillingDate`가 이 달에 속하는 기록이 코호트다 (SPEC §12) */
  month: string;
  metrics: ChurnMetrics;
  /**
   * 대상 항목을 뺀 같은 `serviceCategory` 항목들의 기록을 합쳐 계산한 지표. 개별 항목명·ID는 담지 않는다.
   * 그 항목들에 이 달 기록이 하나도 없으면 `null`이다. 최소 표본은 적용하지 않는다(D-17).
   * `itemCount`는 집계 대상 항목 수이며 이 달 기록이 없는 항목도 포함한다.
   */
  categoryAverage: (ChurnMetrics & { itemCount: number }) | null;
  /** 그 달(KST) `FeaturedEvent` 건수. `SponsoredTrial`만 기록되므로 방어 대상 서비스는 0이다 */
  featured: { impressions: number; clicks: number };
}

/**
 * 발표용 이탈 분석 요약 (D-17, SPEC §12). 기록 상태·사유 건수는 Trial Tracking의 공개 집계 조회로만 얻는다.
 * 건수만 다루므로 개인 식별 정보는 이 모듈에 들어오지 않는다.
 */
export async function getChurnSummary(
  deps: AnalyticsDeps,
  catalogItemId: string,
  month: string,
): Promise<ChurnSummary> {
  const range = monthRange(month);
  // 보이지 않는 항목(SUBMITTED·REJECTED·없음)은 NOT_FOUND로 던진다
  const item = await deps.catalog.getCatalogItem(catalogItemId);
  const peers = (await deps.catalog.listCatalog({ category: item.serviceCategory })).filter(
    (peer) => peer.id !== item.id,
  );

  const [own, peerCounts, featured] = await Promise.all([
    deps.trialTracking.aggregateTrialOutcomes({ catalogItemIds: [item.id], month }),
    deps.trialTracking.aggregateTrialOutcomes({
      catalogItemIds: peers.map((peer) => peer.id),
      month,
    }),
    countFeaturedEvents(deps.db, item.id, range),
  ]);

  return {
    catalogItemId: item.id,
    itemName: item.name,
    serviceCategory: item.serviceCategory,
    month,
    metrics: toChurnMetrics(own, EXIT_REASONS),
    categoryAverage:
      peerCounts.total === 0
        ? null
        : { ...toChurnMetrics(peerCounts, EXIT_REASONS), itemCount: peers.length },
    featured,
  };
}
