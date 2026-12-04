import type { components } from '../../../../shared/api-types';

export type PublicationStatus = components['schemas']['PublicationStatus'];

// SPEC §2: 검수 결과로 SUBMITTED → PUBLISHED | REJECTED, 게시 중단은 PUBLISHED → UNPUBLISHED.
// 그 밖의 전이(재게시 포함)는 명세에 없으므로 허용하지 않는다.
const ALLOWED: Record<PublicationStatus, readonly PublicationStatus[]> = {
  SUBMITTED: ['PUBLISHED', 'REJECTED'],
  PUBLISHED: ['UNPUBLISHED'],
  REJECTED: [],
  UNPUBLISHED: [],
};

export const canChangePublicationStatus = (from: PublicationStatus, to: PublicationStatus) =>
  ALLOWED[from].includes(to);

/** 소유 파트너는 게시 전(SUBMITTED)에만 바꾼다. 게시 뒤에 바뀌면 쌓인 FeaturedEvent·ChurnReport의 귀속이 달라진다 (T61) */
export const canChangeOwnerPartner = (status: PublicationStatus) => status === 'SUBMITTED';
