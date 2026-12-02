import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createAnalyticsService } from '../../src/worker/modules/analytics';
import { createCatalogService } from '../../src/worker/modules/catalog';
import { seedItem } from '../support/catalog-seed';
import { FakeClock } from '../support/fake-clock';
import { insertUser } from '../support/user-seed';

function setup(start = '2026-12-02T01:00:00.000Z') {
  const clock = new FakeClock(start);
  const catalog = createCatalogService({ db: env.DB, clock });
  const analytics = createAnalyticsService({ db: env.DB, clock, catalog });
  return { clock, catalog, analytics };
}

const event = (userId: string, catalogItemId: string, overrides = {}) => ({
  userId,
  catalogItemId,
  placement: 'LOUNGE' as const,
  type: 'IMPRESSION' as const,
  ...overrides,
});

describe('BA FeaturedEvent 기록 [S3][T60]', () => {
  it('노출은 같은 사용자·항목·위치에서 하루 1회만 기록한다', async () => {
    const { catalog, analytics, clock } = setup();
    const item = await seedItem(catalog, 'PUBLISHED', { kind: 'SPONSORED_TRIAL' });
    const userId = await insertUser();

    const first = await analytics.recordFeaturedEvent(event(userId, item.id));
    clock.advanceBy(3 * 60 * 60 * 1000);
    const again = await analytics.recordFeaturedEvent(event(userId, item.id));

    expect(first).toEqual({ recorded: true });
    expect(again).toEqual({ recorded: false });
  });

  it('사용자·항목·위치가 다르면 같은 날에도 각각 기록한다', async () => {
    const { catalog, analytics } = setup();
    const a = await seedItem(catalog, 'PUBLISHED', { kind: 'SPONSORED_TRIAL' });
    const b = await seedItem(catalog, 'PUBLISHED', { kind: 'SPONSORED_TRIAL' });
    const user1 = await insertUser();
    const user2 = await insertUser();
    await catalog.setFeaturedSlots({ userId: 'op' }, [a.id]);
    await analytics.recordFeaturedEvent(event(user1, a.id));

    const results = await Promise.all([
      analytics.recordFeaturedEvent(event(user2, a.id)),
      analytics.recordFeaturedEvent(event(user1, b.id)),
      analytics.recordFeaturedEvent(event(user1, a.id, { placement: 'FEATURED_SLOT' })),
    ]);

    expect(results).toEqual([{ recorded: true }, { recorded: true }, { recorded: true }]);
  });

  it('KST 날짜가 바뀌면(23:59 → 00:00) 같은 노출을 다시 기록한다', async () => {
    // 2026-12-02 23:59 KST = 14:59 UTC
    const { catalog, analytics, clock } = setup('2026-12-02T14:59:00.000Z');
    const item = await seedItem(catalog, 'PUBLISHED', { kind: 'SPONSORED_TRIAL' });
    const userId = await insertUser();
    await analytics.recordFeaturedEvent(event(userId, item.id));

    clock.set('2026-12-02T15:00:00.000Z');
    const nextDay = await analytics.recordFeaturedEvent(event(userId, item.id));

    expect(nextDay).toEqual({ recorded: true });
  });

  it('클릭은 중복 제거하지 않고 매번 기록한다', async () => {
    const { catalog, analytics } = setup();
    const item = await seedItem(catalog, 'PUBLISHED', { kind: 'SPONSORED_TRIAL' });
    const userId = await insertUser();

    const results = [
      await analytics.recordFeaturedEvent(event(userId, item.id, { type: 'CLICK' })),
      await analytics.recordFeaturedEvent(event(userId, item.id, { type: 'CLICK' })),
    ];

    expect(results).toEqual([{ recorded: true }, { recorded: true }]);
  });

  it('FEATURED_SLOT 이벤트는 지금 슬롯에 올라 있는 항목만 기록한다', async () => {
    const { catalog, analytics } = setup();
    const inSlot = await seedItem(catalog, 'PUBLISHED', { kind: 'SPONSORED_TRIAL' });
    const notInSlot = await seedItem(catalog, 'PUBLISHED', { kind: 'SPONSORED_TRIAL' });
    const userId = await insertUser();
    await catalog.setFeaturedSlots({ userId: 'op' }, [inSlot.id]);

    const ok = await analytics.recordFeaturedEvent(
      event(userId, inSlot.id, { placement: 'FEATURED_SLOT' }),
    );
    await expect(
      analytics.recordFeaturedEvent(event(userId, notInSlot.id, { placement: 'FEATURED_SLOT' })),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });

    expect(ok).toEqual({ recorded: true });
  });

  it('ALTERNATIVE_MATCH_BANNER는 대안 매칭(T62) 전까지 기록하지 않는다', async () => {
    const { catalog, analytics } = setup();
    const item = await seedItem(catalog, 'PUBLISHED', { kind: 'SPONSORED_TRIAL' });
    const userId = await insertUser();

    await expect(
      analytics.recordFeaturedEvent(
        event(userId, item.id, { placement: 'ALTERNATIVE_MATCH_BANNER' }),
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  });

  it('게시 중인 SponsoredTrial이 아니면 기록하지 않는다', async () => {
    const { catalog, analytics } = setup();
    const userId = await insertUser();
    const guarded = await seedItem(catalog, 'PUBLISHED');
    const unpublished = await seedItem(catalog, 'UNPUBLISHED', { kind: 'SPONSORED_TRIAL' });
    const submitted = await seedItem(catalog, 'SUBMITTED');

    for (const item of [guarded, unpublished]) {
      await expect(analytics.recordFeaturedEvent(event(userId, item.id))).rejects.toMatchObject({
        code: 'VALIDATION_FAILED',
      });
    }
    for (const id of [submitted.id, 'no-such-item']) {
      await expect(analytics.recordFeaturedEvent(event(userId, id))).rejects.toMatchObject({
        code: 'NOT_FOUND',
      });
    }
  });
});
