import { toUtcInstant } from '../../../../shared/kst-date';
import { newId } from '../../../platform/id';
import type { CatalogItemPublicView } from '../../catalog';
import type { AnalyticsDeps } from '../deps';
import {
  frequencyWindowStart,
  isAlternativeMatchTrigger,
  selectCandidate,
} from '../domain/alternative-match';
import {
  hasBannerImpressionAfter,
  insertBannerImpressionOnce,
  lastImpressionAtByItem,
} from '../infra/featured-event-repo';

export interface PickAlternativeMatchCommand {
  userId: string;
  trialRecordId: string;
}

/**
 * 대안 매칭 배너 (SPEC §11, 스토리 33·36, D-17). 후보를 고르면 같은 처리에서 배너 노출(`IMPRESSION`)을 기록한다.
 * 조건에 맞지 않거나 최근 7일에 이미 배너를 보였으면 `null`이다. 남의 기록은 `NOT_FOUND`다.
 */
export async function pickAlternativeMatch(
  deps: AnalyticsDeps,
  cmd: PickAlternativeMatchCommand,
): Promise<CatalogItemPublicView | null> {
  const trial = await deps.trialTracking.getTrialRecord(cmd);
  const nowDate = deps.clock.now();
  if (!isAlternativeMatchTrigger(trial, nowDate)) return null;

  const now = toUtcInstant(nowDate);
  const since = toUtcInstant(frequencyWindowStart(nowDate));
  if (await hasBannerImpressionAfter(deps.db, cmd.userId, since)) return null;

  const from = await deps.catalog.getCatalogItem(trial.catalogItemId);
  const owned = new Set(await deps.trialTracking.listTrialCatalogItemIds(cmd.userId));
  // 라운지는 게시 중인 SponsoredTrial만 돌려준다. 방금 해지한 항목은 기록이 있어 owned에도 들어 있다
  const candidates = (await deps.catalog.listLounge()).filter(
    (item) =>
      item.serviceCategory === from.serviceCategory &&
      item.id !== trial.catalogItemId &&
      !owned.has(item.id),
  );
  const picked = selectCandidate(
    candidates,
    await lastImpressionAtByItem(deps.db, cmd.userId),
    deps.random ?? Math.random,
  );
  if (picked === undefined) return null;

  // 확인 뒤 동시 요청이 먼저 노출을 기록했으면 이 요청은 보이지 않는다 (7일 1회)
  const recorded = await insertBannerImpressionOnce(
    deps.db,
    {
      id: newId(),
      catalogItemId: picked.id,
      placement: 'ALTERNATIVE_MATCH_BANNER',
      type: 'IMPRESSION',
      userId: cmd.userId,
      occurredAt: now,
    },
    since,
  );
  return recorded ? picked : null;
}
