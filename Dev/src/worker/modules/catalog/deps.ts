import type { Clock } from '../../platform/clock';
import type { BlobStore } from '../../ports/blob-store';

export interface CatalogDeps {
  db: D1Database;
  clock: Clock;
  /** 로고 저장소(T11). production에는 R2가 아직 없어 비어 있을 수 있고, 그 경우 로고 업로드만 못 한다 */
  blobs?: BlobStore;
}

/** 변경 이력의 `changedBy`로 남길 운영자. 세션 사용자(`AuthenticatedUser`)가 구조적으로 맞는다 */
export interface CatalogActor {
  userId: string;
}
