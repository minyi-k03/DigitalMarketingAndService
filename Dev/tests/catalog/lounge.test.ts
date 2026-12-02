import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCatalogService } from '../../src/worker/modules/catalog';
import { seedItem } from '../support/catalog-seed';
import { FakeClock } from '../support/fake-clock';

function setup() {
  const clock = new FakeClock('2026-12-02T01:00:00.000Z');
  const catalog = createCatalogService({ db: env.DB, clock });
  return { clock, catalog };
}

/** 시각을 1분씩 앞으로 보내며 게시해, 게시 시각이 서로 다른 제휴 체험을 만든다 */
async function publishSponsored(ctx: ReturnType<typeof setup>, name: string) {
  ctx.clock.advanceBy(60_000);
  return seedItem(ctx.catalog, 'PUBLISHED', { kind: 'SPONSORED_TRIAL', name });
}

describe('CM 제휴 체험 라운지 [S3][T60]', () => {
  it('V-02 PUBLISHED SponsoredTrial만 최근 게시 순으로 돌려준다', async () => {
    const ctx = setup();
    const first = await publishSponsored(ctx, '먼저 게시');
    const second = await publishSponsored(ctx, '나중 게시');
    const guarded = await seedItem(ctx.catalog, 'PUBLISHED');
    const unpublished = await seedItem(ctx.catalog, 'UNPUBLISHED', { kind: 'SPONSORED_TRIAL' });
    const submitted = await seedItem(ctx.catalog, 'SUBMITTED');
    const rejected = await seedItem(ctx.catalog, 'REJECTED');

    const ids = (await ctx.catalog.listLounge()).map((item) => item.id);

    expect(ids.indexOf(second.id)).toBeGreaterThanOrEqual(0);
    expect(ids.indexOf(second.id)).toBeLessThan(ids.indexOf(first.id));
    for (const hidden of [guarded, unpublished, submitted, rejected]) {
      expect(ids).not.toContain(hidden.id);
    }
  });

  it('공개 응답에는 해지 직링크·소유 파트너 같은 관리 필드가 없다 [V-03]', async () => {
    const ctx = setup();
    const item = await publishSponsored(ctx, '관리 필드 확인');

    const view = (await ctx.catalog.listLounge()).find((entry) => entry.id === item.id);

    expect(view).toMatchObject({ kind: 'SPONSORED_TRIAL', publicationStatus: 'PUBLISHED' });
    expect(view).toHaveProperty('signupUrl');
    for (const hidden of [
      'escapeLink',
      'escapeLinkFallbackUrl',
      'ownerPartnerId',
      'darkPatternScores',
    ]) {
      expect(view).not.toHaveProperty(hidden);
    }
  });
});
