import {
  changePublicationStatus,
  createCatalogItem,
  getAdminCatalogItem,
  listAdminCatalogItems,
  listChangeLogs,
  updateCatalogItem,
  type UpdateCatalogItemRequest,
} from './application/admin';
import { setFeaturedSlots } from './application/featured-slots';
import { uploadLogo } from './application/logo';
import { createPartner, listPartners } from './application/partners';
import {
  getCatalogItem,
  getEscapeContent,
  getTrackingTerms,
  listCatalog,
  listFeaturedSlots,
  listLounge,
  type ListCatalogFilter,
} from './application/queries';
import type { CatalogActor, CatalogDeps } from './deps';
import type { PublicationStatus } from './domain/publication-status';

export type { CatalogActor, CatalogDeps } from './deps';
export { FEATURED_SLOT_COUNT } from './domain/featured-slots';
export { MAX_LOGO_BYTES } from './domain/logo-image';
export type { CatalogItem, Partner, PublicationStatus } from './infra/catalog-repo';
export type {
  CatalogItemPublicView,
  EscapeContent,
  ListCatalogFilter,
  TrackingTerms,
} from './application/queries';

type CreateInput = Parameters<typeof createCatalogItem>[2];

/** Catalog & Marketplace 모듈의 공개 인터페이스. 다른 모듈은 이 객체로만 호출한다 */
export function createCatalogService(deps: CatalogDeps) {
  return {
    createCatalogItem: (actor: CatalogActor, input: CreateInput) =>
      createCatalogItem(deps, actor, input),
    updateCatalogItem: (actor: CatalogActor, id: string, request: UpdateCatalogItemRequest) =>
      updateCatalogItem(deps, actor, id, request),
    uploadLogo: (actor: CatalogActor, id: string, file: Uint8Array) =>
      uploadLogo(deps, actor, id, file),
    getAdminCatalogItem: (id: string) => getAdminCatalogItem(deps, id),
    listAdminCatalogItems: (filter?: { publicationStatus?: PublicationStatus }) =>
      listAdminCatalogItems(deps, filter),
    changePublicationStatus: (actor: CatalogActor, id: string, to: PublicationStatus) =>
      changePublicationStatus(deps, actor, id, to),
    listChangeLogs: (catalogItemId: string) => listChangeLogs(deps, catalogItemId),
    createPartner: (input: Parameters<typeof createPartner>[1]) => createPartner(deps, input),
    listPartners: () => listPartners(deps),
    listCatalog: (filter?: ListCatalogFilter) => listCatalog(deps, filter),
    listLounge: () => listLounge(deps),
    listFeaturedSlots: () => listFeaturedSlots(deps),
    setFeaturedSlots: (actor: CatalogActor, catalogItemIds: string[]) =>
      setFeaturedSlots(deps, actor, catalogItemIds),
    getCatalogItem: (id: string) => getCatalogItem(deps, id),
    getTrackingTerms: (id: string) => getTrackingTerms(deps, id),
    getEscapeContent: (id: string) => getEscapeContent(deps, id),
  };
}

export type CatalogService = ReturnType<typeof createCatalogService>;
