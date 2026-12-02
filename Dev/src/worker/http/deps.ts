import type { AnalyticsService } from '../modules/analytics';
import type { CatalogService } from '../modules/catalog';
import type { EscapeBridgeService } from '../modules/escape-bridge';
import type { IdentityService } from '../modules/identity';
import type { TrialTrackingService } from '../modules/trial-tracking';
import type { Clock } from '../platform/clock';
import type { Logger } from './logger';

/** composition root(index.ts)가 만들어 HTTP 앱에 주입하는 의존성. 모듈·포트가 생기면 여기에 더한다 */
export interface AppDeps {
  clock: Clock;
  db: D1Database;
  logger: Logger;
  identity: IdentityService;
  catalog: CatalogService;
  trialTracking: TrialTrackingService;
  escapeBridge: EscapeBridgeService;
  analytics: AnalyticsService;
}
