import type { Clock } from '../../platform/clock';
import type { CatalogService } from '../catalog';
import type { TrialTrackingService } from '../trial-tracking';

export interface AnalyticsDeps {
  /** 자기 소유 테이블(`featured_events`)만 읽고 쓴다 (architecture §2) */
  db: D1Database;
  /** 발생 시각과 '하루' 판정(KST) 기준. `Date.now()`는 쓰지 않는다 */
  clock: Clock;
  /** 대상 항목의 종류·게시 상태는 카탈로그의 공개 조회로만 확인한다 (architecture §3) */
  catalog: Pick<CatalogService, 'getCatalogItem' | 'listFeaturedSlots' | 'listCatalog'>;
  /** 기록 상태·이탈 사유는 TT의 공개 집계 조회로만 읽는다 (architecture §3.2) */
  trialTracking: Pick<TrialTrackingService, 'aggregateTrialOutcomes'>;
}
