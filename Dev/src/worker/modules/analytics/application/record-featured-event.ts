import { addDays, kstAt, todayKst, toUtcInstant } from '../../../../shared/kst-date';
import { DomainError } from '../../../platform/errors';
import { newId } from '../../../platform/id';
import type { AnalyticsDeps } from '../deps';
import type { FeaturedEventType, FeaturedPlacement } from '../domain/featured-event';
import { frequencyWindowStart } from '../domain/alternative-match';
import { hasBannerImpressionAfter, insertFeaturedEvent } from '../infra/featured-event-repo';

export interface RecordFeaturedEventCommand {
  userId: string;
  catalogItemId: string;
  placement: FeaturedPlacement;
  type: FeaturedEventType;
}

/**
 * 제휴 체험의 노출·클릭을 기록한다 (SPEC §11 FeaturedEvent, V-02). 대상은 게시 중인 SponsoredTrial뿐이고,
 * 노출은 같은 사용자·항목·위치 기준 하루(KST) 1회로 중복 제거한다. 클릭은 매번 기록한다.
 */
export async function recordFeaturedEvent(
  deps: AnalyticsDeps,
  cmd: RecordFeaturedEventCommand,
): Promise<{ recorded: boolean }> {
  // 보이지 않는 항목(SUBMITTED·REJECTED·없음)은 NOT_FOUND로 던진다
  const item = await deps.catalog.getCatalogItem(cmd.catalogItemId);
  if (item.kind !== 'SPONSORED_TRIAL' || item.publicationStatus !== 'PUBLISHED') {
    throw new DomainError('VALIDATION_FAILED', '게시 중인 제휴 체험만 기록할 수 있습니다', {
      errors: [{ field: 'catalogItemId', message: '게시 중인 제휴 체험이 아닙니다' }],
    });
  }

  await assertPlacementShowsItem(deps, cmd);

  const today = todayKst(deps.clock);
  const recorded = await insertFeaturedEvent(
    deps.db,
    {
      id: newId(),
      catalogItemId: cmd.catalogItemId,
      placement: cmd.placement,
      type: cmd.type,
      userId: cmd.userId,
      occurredAt: toUtcInstant(deps.clock.now()),
    },
    { start: kstAt(today, '00:00'), end: kstAt(addDays(today, 1), '00:00') },
  );
  return { recorded };
}

/**
 * 그 위치에 실제로 보이는 항목의 이벤트만 받는다. 클라이언트가 임의의 위치를 보내 노출·클릭 수를
 * 부풀리지 못하게 한다. 라운지는 게시 중인 제휴 체험 전체가 대상이라 위 검사로 충분하다.
 */
async function assertPlacementShowsItem(
  deps: AnalyticsDeps,
  { placement, catalogItemId, type, userId }: RecordFeaturedEventCommand,
): Promise<void> {
  const reject = (message: string) =>
    new DomainError('VALIDATION_FAILED', message, { errors: [{ field: 'placement', message }] });

  if (placement === 'FEATURED_SLOT') {
    const slots = await deps.catalog.listFeaturedSlots();
    if (!slots.some((item) => item.id === catalogItemId)) {
      throw reject('피처드 슬롯에 올라 있지 않은 항목입니다');
    }
  }
  if (placement === 'ALTERNATIVE_MATCH_BANNER') {
    // 배너 노출은 서버가 후보를 고를 때(`pickAlternativeMatch`) 직접 기록한다. 클릭은 그 노출이 최근 7일 안에 있을 때만 받는다
    if (type !== 'CLICK') throw reject('대안 매칭 배너의 노출은 직접 기록할 수 없습니다');
    const since = toUtcInstant(frequencyWindowStart(deps.clock.now()));
    if (!(await hasBannerImpressionAfter(deps.db, userId, since, catalogItemId))) {
      throw reject('이 사용자에게 노출된 대안 매칭 배너가 아닙니다');
    }
  }
}
