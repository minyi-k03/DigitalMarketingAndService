import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createAnalyticsService } from '../../src/worker/modules/analytics';
import { seedItem } from '../support/catalog-seed';
import { buildTrialTracking } from '../support/trial-tracking';
import { insertUser } from '../support/user-seed';

function setup(start = '2026-12-02T01:00:00.000Z') {
  const { clock, catalog, trialTracking } = buildTrialTracking(start);
  const analytics = createAnalyticsService({ db: env.DB, clock, catalog, trialTracking });
  return { clock, catalog, analytics, trialTracking };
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

  it('ALTERNATIVE_MATCH_BANNER 노출은 이 API로 기록하지 않는다 (서버가 배너를 고를 때만 기록)', async () => {
    const { catalog, analytics } = setup();
    const item = await seedItem(catalog, 'PUBLISHED', { kind: 'SPONSORED_TRIAL' });
    const userId = await insertUser();

    await expect(
      analytics.recordFeaturedEvent(
        event(userId, item.id, { placement: 'ALTERNATIVE_MATCH_BANNER' }),
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  });

  it('ALTERNATIVE_MATCH_BANNER 클릭은 최근 7일에 그 항목의 배너 노출이 있을 때만 기록한다 [T62]', async () => {
    const { catalog, analytics, clock, trialTracking } = setup();
    // 같은 파일의 테스트는 D1을 공유한다. 앞 테스트의 제휴 체험이 배너 후보로 섞이지 않도록 게시를 내려 둔다
    await env.DB.prepare(
      "UPDATE catalog_items SET publication_status = 'UNPUBLISHED' WHERE kind = 'SPONSORED_TRIAL'",
    ).run();
    const item = await seedItem(catalog, 'PUBLISHED', { kind: 'SPONSORED_TRIAL' });
    const userId = await insertUser();
    const click = (itemId: string) =>
      event(userId, itemId, { placement: 'ALTERNATIVE_MATCH_BANNER', type: 'CLICK' });

    // 배너를 본 적이 없으면 클릭을 부풀릴 수 없다
    await expect(analytics.recordFeaturedEvent(click(item.id))).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    });

    const from = await seedItem(catalog, 'PUBLISHED');
    const record = await trialTracking.createTrialRecord({ userId, catalogItemId: from.id });
    const ref = { userId, trialRecordId: record.id };
    await trialTracking.startCancelAttempt({ ...ref, exitReason: 'PRICE_BURDEN' });
    await trialTracking.confirmCancel(ref);
    expect((await analytics.pickAlternativeMatch(ref))?.id).toBe(item.id);

    expect(await analytics.recordFeaturedEvent(click(item.id))).toEqual({ recorded: true });

    // 7일이 지나면 그 노출로는 더 이상 클릭을 받지 않는다
    clock.advanceBy(7 * 24 * 60 * 60 * 1000);
    await expect(analytics.recordFeaturedEvent(click(item.id))).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    });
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
