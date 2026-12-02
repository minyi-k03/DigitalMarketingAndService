import { DomainError } from '../../../platform/errors';
import type { CatalogActor, CatalogDeps } from '../deps';
import { FEATURED_SLOT_COUNT } from '../domain/featured-slots';
import { findItemById, replaceFeaturedSlotsStatements } from '../infra/catalog-repo';
import { listFeaturedSlots, type CatalogItemPublicView } from './queries';

const invalid = (message: string, field = 'catalogItemIds') =>
  new DomainError('VALIDATION_FAILED', message, { errors: [{ field, message }] });

/**
 * 피처드 슬롯 전체를 `catalogItemIds` 순서로 지정한다 (SPEC §16, V-02). 이전 지정은 모두 대체한다.
 * 모든 항목이 게시 중인 SponsoredTrial이어야 하고, 하나라도 어긋나면 아무것도 바꾸지 않는다.
 */
export async function setFeaturedSlots(
  deps: CatalogDeps,
  _actor: CatalogActor,
  catalogItemIds: string[],
): Promise<CatalogItemPublicView[]> {
  if (catalogItemIds.length > FEATURED_SLOT_COUNT) {
    throw invalid(`피처드 슬롯은 최대 ${FEATURED_SLOT_COUNT}개입니다`);
  }
  if (new Set(catalogItemIds).size !== catalogItemIds.length) {
    throw invalid('같은 항목을 두 번 지정할 수 없습니다');
  }
  for (const id of catalogItemIds) {
    const item = await findItemById(deps.db, id);
    if (!item) throw invalid(`존재하지 않는 항목입니다: ${id}`);
    if (item.kind !== 'SPONSORED_TRIAL' || item.publicationStatus !== 'PUBLISHED') {
      throw invalid(`게시 중인 제휴 체험만 슬롯에 올릴 수 있습니다: ${id}`);
    }
  }

  await deps.db.batch(replaceFeaturedSlotsStatements(deps.db, catalogItemIds));
  return listFeaturedSlots(deps);
}
