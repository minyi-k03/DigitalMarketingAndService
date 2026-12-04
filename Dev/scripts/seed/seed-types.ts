// 시드 입력 타입 (T35). Node가 타입을 지우고 실행하므로(type stripping) `import type`만 쓴다.
import type { components } from '../../src/shared/api-types.ts';

type CatalogItemInput = components['schemas']['CatalogItemInput'];

/**
 * N5에서 사람이 직접 확인한 `GuardedService` 한 건.
 * 해지 화면을 따라가 확인한 값만 넣는다(`docs/n5-cancel-path-verification.md`, `implementation-plan.md` §7.3).
 */
export type GuardedServiceSeed = Omit<CatalogItemInput, 'kind' | 'ownerPartnerId'> & {
  /** 시드 ID(`seed-item-<seedKey>`)를 정하는 영문 소문자·숫자·하이픈 키. 바꾸면 다른 항목으로 취급해 다시 들어간다 */
  seedKey: string;
  /** 해지 경로를 직접 확인한 날짜(KST `YYYY-MM-DD`). 기록표의 `lastVerifiedAt` */
  lastVerifiedAt: string;
  logoUrl?: string;
};

/**
 * 발표용 가상 `GuardedService`(목업). N5 직접 확인값이 아니라 지어낸 서비스이므로 실존 서비스 이름·주소를 쓰지 않고
 * 이름에 '시연용'을 넣으며 주소는 example.com만 쓴다. 확인일은 시드를 넣은 날(KST)로 채운다.
 */
export type DemoGuardedService = Omit<GuardedServiceSeed, 'lastVerifiedAt'>;

/** 가상 파트너(실존 회사 사칭 금지). 이름에 '시연용'을 넣는다 */
export interface DemoPartner {
  id: string;
  companyName: string;
  contactEmail: string;
}

/** 가상 SponsoredTrial. `publishedDaysAgo`는 라운지 정렬(최근 게시 순)에, `featuredOrder`는 슬롯 순서에 쓴다 */
export type DemoSponsoredTrial = Omit<CatalogItemInput, 'kind'> & {
  seedKey: string;
  /** 정적 로고 경로(`src/web/public` 아래). 시드는 로고가 비어 있는 행만 채운다 */
  logoUrl?: string;
  ownerPartnerId: string;
  signupUrl: string;
  publishedDaysAgo: number;
  featuredOrder?: number;
};

export interface SeedOptions {
  /** 시드 기준 시각(UTC ISO 8601). 직전 달·이번 달 코호트와 게시 시각의 기준이다 */
  now: string;
  /** N5에서 직접 확인한 항목. 비어 있으면 N5 항목은 넣지 않는다 */
  guardedServices: readonly GuardedServiceSeed[];
  /** 발표용 가상 GuardedService. 생략하면 `DEMO_GUARDED_SERVICES` 8개를 넣고, `[]`이면 넣지 않는다 */
  demoGuardedServices?: readonly DemoGuardedService[];
}
