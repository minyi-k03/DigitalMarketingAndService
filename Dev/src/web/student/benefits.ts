import type { components } from '../../shared/api-types';
import { filterCatalog, type CatalogListItem, type CategoryFilter } from '../catalog/filter';

type PublicView = components['schemas']['CatalogItemPublicView'];

/** 대학생 혜택 탭이 읽는 필드만 좁혀 둔다. 화면은 `CatalogItemPublicView` 전체를 넘긴다 */
export type StudentBenefitCandidate = CatalogListItem & Pick<PublicView, 'eduBenefit'>;

/**
 * 학생 혜택(`eduBenefit`)이 등록된 카탈로그 항목만 분야별로 모은다 (SPEC 스토리 5).
 * 순서와 게시 중단 항목 처리는 카탈로그 목록과 같다(서버 순서, 게시 중단은 뒤로 — D-13).
 */
export function studentBenefitItems<T extends StudentBenefitCandidate>(
  items: readonly T[],
  category: CategoryFilter,
): T[] {
  return filterCatalog(
    items.filter((item) => item.eduBenefit !== undefined),
    { category, query: '' },
  );
}
