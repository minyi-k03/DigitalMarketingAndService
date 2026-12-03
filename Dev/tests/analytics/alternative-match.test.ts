import { env } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';
import type { components } from '../../src/shared/api-types';
import { createAnalyticsService } from '../../src/worker/modules/analytics';
import type { CatalogItemInput } from '../support/catalog-fixtures';
import { seedItem } from '../support/catalog-seed';
import { buildTrialTracking } from '../support/trial-tracking';
import { insertUser } from '../support/user-seed';

// 2026-12-02 10:00 KST
const START = '2026-12-02T01:00:00.000Z';
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

type ExitReason = components['schemas']['ExitReason'];

/** `random`은 동률 선정 확인용으로 바꿔 끼울 수 있다. 기본은 항상 첫 후보 */
function setup(random: () => number = () => 0) {
  const ctx = buildTrialTracking(START);
  const analytics = createAnalyticsService({
    db: env.DB,
    clock: ctx.clock,
    catalog: ctx.catalog,
    trialTracking: ctx.trialTracking,
    random,
  });
  const guarded = (overrides: Partial<CatalogItemInput> = {}) =>
    seedItem(ctx.catalog, 'PUBLISHED', overrides);
  const sponsored = (overrides: Partial<CatalogItemInput> = {}) =>
    seedItem(ctx.catalog, 'PUBLISHED', { kind: 'SPONSORED_TRIAL', ...overrides });
  /** 사용자가 `itemId`를 등록한 뒤 해지 확정까지 끝낸다 */
  const cancel = async (userId: string, itemId: string, exitReason: ExitReason) => {
    const record = await ctx.trialTracking.createTrialRecord({ userId, catalogItemId: itemId });
    const ref = { userId, trialRecordId: record.id };
    await ctx.trialTracking.startCancelAttempt({ ...ref, exitReason });
    await ctx.trialTracking.confirmCancel(ref);
    return ref;
  };
  return { ...ctx, analytics, guarded, sponsored, cancel };
}

// 같은 파일의 테스트는 D1을 공유한다. 앞 테스트의 제휴 체험이 후보로 섞이지 않도록 게시를 내려 둔다
beforeEach(async () => {
  await env.DB.prepare(
    "UPDATE catalog_items SET publication_status = 'UNPUBLISHED' WHERE kind = 'SPONSORED_TRIAL'",
  ).run();
});

describe('BA 대안 매칭 pickAlternativeMatch [S33][S36][T62]', () => {
  it('해지 확정 직후 같은 분야의 게시 중인 제휴 체험을 돌려주고 배너 노출을 기록한다', async () => {
    const { analytics, guarded, sponsored, cancel } = setup();
    const from = await guarded();
    const alt = await sponsored();
    const userId = await insertUser();
    const ref = await cancel(userId, from.id, 'PRICE_BURDEN');

    const picked = await analytics.pickAlternativeMatch(ref);

    expect(picked?.id).toBe(alt.id);
    const { results } = await env.DB.prepare(
      'SELECT catalog_item_id, placement, type FROM featured_events WHERE user_id = ?',
    )
      .bind(userId)
      .all();
    expect(results).toEqual([
      { catalog_item_id: alt.id, placement: 'ALTERNATIVE_MATCH_BANNER', type: 'IMPRESSION' },
    ]);
  });

  const bannerEvents = async (userId: string) => {
    const { results } = await env.DB.prepare(
      "SELECT type FROM featured_events WHERE user_id = ? AND placement = 'ALTERNATIVE_MATCH_BANNER'",
    )
      .bind(userId)
      .all();
    return results;
  };

  it('SHORT_TERM_GOAL_MET 사유는 대상이 아니라 null이고 노출도 기록하지 않는다', async () => {
    const { analytics, guarded, sponsored, cancel } = setup();
    const from = await guarded();
    await sponsored();
    const userId = await insertUser();
    const ref = await cancel(userId, from.id, 'SHORT_TERM_GOAL_MET');

    expect(await analytics.pickAlternativeMatch(ref)).toBeNull();
    expect(await bannerEvents(userId)).toEqual([]);
  });

  it.each(['PRICE_BURDEN', 'LACK_OF_FEATURES', 'COMPLEX_UX', 'MOVED_TO_ALTERNATIVE'] as const)(
    '대상 사유 %s는 후보를 돌려준다',
    async (reason) => {
      const { analytics, guarded, sponsored, cancel } = setup();
      const from = await guarded();
      const alt = await sponsored();
      const ref = await cancel(await insertUser(), from.id, reason);

      expect((await analytics.pickAlternativeMatch(ref))?.id).toBe(alt.id);
    },
  );

  it('CANCELED_CONFIRMED가 아닌 기록(CANCEL_ATTEMPTED·TRACKING)은 null이다', async () => {
    const { analytics, trialTracking, guarded, sponsored } = setup();
    const from = await guarded();
    await sponsored();
    const userId = await insertUser();
    const attempted = await trialTracking.createTrialRecord({ userId, catalogItemId: from.id });
    const attemptedRef = { userId, trialRecordId: attempted.id };
    await trialTracking.startCancelAttempt({ ...attemptedRef, exitReason: 'PRICE_BURDEN' });
    const other = await guarded();
    const tracking = await trialTracking.createTrialRecord({ userId, catalogItemId: other.id });

    expect(await analytics.pickAlternativeMatch(attemptedRef)).toBeNull();
    expect(await analytics.pickAlternativeMatch({ userId, trialRecordId: tracking.id })).toBeNull();
  });

  it('해지 확정 후 24시간이 지나면 null이고, 24시간 안이면 후보를 돌려준다', async () => {
    const { analytics, clock, guarded, sponsored, cancel } = setup();
    const from = await guarded();
    await sponsored();
    const user1 = await insertUser();
    const user2 = await insertUser();
    const ref1 = await cancel(user1, from.id, 'PRICE_BURDEN');
    const ref2 = await cancel(user2, from.id, 'PRICE_BURDEN');

    clock.advanceBy(DAY);
    const atLimit = await analytics.pickAlternativeMatch(ref1);
    clock.advanceBy(1);
    const afterLimit = await analytics.pickAlternativeMatch(ref2);

    expect(atLimit).not.toBeNull();
    expect(afterLimit).toBeNull();
  });

  it('확정 시각이 현재보다 미래인 기록은 직후로 보지 않아 null이다', async () => {
    const { analytics, clock, guarded, sponsored, cancel } = setup();
    const from = await guarded();
    await sponsored();
    const ref = await cancel(await insertUser(), from.id, 'PRICE_BURDEN');

    // 확정(START) 1ms 전으로 시계를 돌린다
    clock.set('2026-12-02T00:59:59.999Z');

    expect(await analytics.pickAlternativeMatch(ref)).toBeNull();
  });

  it('같은 분야의 게시 중인 제휴 체험만 후보다 (다른 분야·미게시·방어 대상 서비스 제외)', async () => {
    const { analytics, catalog, guarded, sponsored, cancel } = setup();
    const from = await guarded({ serviceCategory: 'OTT' });
    await guarded({ serviceCategory: 'OTT' }); // 방어 대상 서비스
    await sponsored({ serviceCategory: 'AI' }); // 다른 분야
    await seedItem(catalog, 'UNPUBLISHED', { kind: 'SPONSORED_TRIAL', serviceCategory: 'OTT' });
    await seedItem(catalog, 'SUBMITTED', { serviceCategory: 'OTT' });
    const userId = await insertUser();
    const ref = await cancel(userId, from.id, 'PRICE_BURDEN');

    expect(await analytics.pickAlternativeMatch(ref)).toBeNull();

    const match = await sponsored({ serviceCategory: 'OTT' });
    expect((await analytics.pickAlternativeMatch(ref))?.id).toBe(match.id);
  });

  it('방금 해지한 항목과 이미 기록이 있는 항목(VOIDED 포함)은 후보에서 뺀다', async () => {
    const { analytics, trialTracking, sponsored, cancel } = setup();
    // 라운지는 최근 게시 순이라, 제외 규칙이 없으면 나중에 만든 항목이 먼저 뽑힌다
    const free = await sponsored();
    const hasVoided = await sponsored();
    const hasActive = await sponsored();
    const justCanceled = await sponsored();
    const userId = await insertUser();
    const active = await trialTracking.createTrialRecord({ userId, catalogItemId: hasActive.id });
    const voided = await trialTracking.createTrialRecord({ userId, catalogItemId: hasVoided.id });
    await trialTracking.voidTrialRecord({ userId, trialRecordId: voided.id });
    const ref = await cancel(userId, justCanceled.id, 'COMPLEX_UX');
    expect(active.status).toBe('TRACKING');

    expect((await analytics.pickAlternativeMatch(ref))?.id).toBe(free.id);
  });

  it('다른 사용자의 기록으로는 NOT_FOUND다', async () => {
    const { analytics, guarded, sponsored, cancel } = setup();
    const from = await guarded();
    await sponsored();
    const owner = await insertUser();
    const other = await insertUser();
    const ref = await cancel(owner, from.id, 'PRICE_BURDEN');

    await expect(
      analytics.pickAlternativeMatch({ userId: other, trialRecordId: ref.trialRecordId }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('최근 7일에 배너를 이미 보였으면 새 해지 확정에도 null이고, 7일이 되면 다시 보인다', async () => {
    const { analytics, clock, guarded, sponsored, cancel } = setup();
    await sponsored();
    await sponsored();
    const userId = await insertUser();
    const first = await cancel(userId, (await guarded()).id, 'PRICE_BURDEN');
    expect(await analytics.pickAlternativeMatch(first)).not.toBeNull();

    clock.advanceBy(7 * DAY - 1);
    const justBefore = await cancel(userId, (await guarded()).id, 'PRICE_BURDEN');
    const blocked = await analytics.pickAlternativeMatch(justBefore);
    clock.advanceBy(1);
    const atSevenDays = await cancel(userId, (await guarded()).id, 'PRICE_BURDEN');
    const allowed = await analytics.pickAlternativeMatch(atSevenDays);

    expect(blocked).toBeNull();
    expect(allowed).not.toBeNull();
  });

  it('같은 기록으로 다시 요청해도 7일 안에는 보이지 않는다 (새로고침으로 노출이 늘지 않는다)', async () => {
    const { analytics, guarded, sponsored, cancel } = setup();
    await sponsored();
    const userId = await insertUser();
    const ref = await cancel(userId, (await guarded()).id, 'PRICE_BURDEN');

    expect(await analytics.pickAlternativeMatch(ref)).not.toBeNull();
    expect(await analytics.pickAlternativeMatch(ref)).toBeNull();
    expect(await bannerEvents(userId)).toHaveLength(1);
  });

  it('다른 사용자는 서로의 7일 제한에 영향을 받지 않는다', async () => {
    const { analytics, guarded, sponsored, cancel } = setup();
    await sponsored();
    const user1 = await insertUser();
    const user2 = await insertUser();
    const ref1 = await cancel(user1, (await guarded()).id, 'PRICE_BURDEN');
    const ref2 = await cancel(user2, (await guarded()).id, 'PRICE_BURDEN');

    expect(await analytics.pickAlternativeMatch(ref1)).not.toBeNull();
    expect(await analytics.pickAlternativeMatch(ref2)).not.toBeNull();
  });

  it('동시에 두 번 요청해도 노출은 한 번만 기록되고 한 요청만 배너를 받는다', async () => {
    const { analytics, guarded, sponsored, cancel } = setup();
    await sponsored();
    const userId = await insertUser();
    const ref1 = await cancel(userId, (await guarded()).id, 'PRICE_BURDEN');
    const ref2 = await cancel(userId, (await guarded()).id, 'COMPLEX_UX');

    const results = await Promise.all([
      analytics.pickAlternativeMatch(ref1),
      analytics.pickAlternativeMatch(ref2),
    ]);

    expect(results.filter((item) => item !== null)).toHaveLength(1);
    expect(await bannerEvents(userId)).toHaveLength(1);
  });

  it('한 번도 노출되지 않은 항목을 먼저, 그다음 가장 오래전에 노출된 항목을 고른다', async () => {
    const { analytics, clock, guarded, sponsored, cancel } = setup();
    const a = await sponsored();
    const b = await sponsored();
    const c = await sponsored();
    const userId = await insertUser();
    // 라운지에서 a(먼저), b(나중)를 봤다. c는 본 적 없다
    await analytics.recordFeaturedEvent({
      userId,
      catalogItemId: a.id,
      placement: 'LOUNGE',
      type: 'IMPRESSION',
    });
    clock.advanceBy(HOUR);
    await analytics.recordFeaturedEvent({
      userId,
      catalogItemId: b.id,
      placement: 'LOUNGE',
      type: 'IMPRESSION',
    });

    const first = await cancel(userId, (await guarded()).id, 'PRICE_BURDEN');
    expect((await analytics.pickAlternativeMatch(first))?.id).toBe(c.id);

    // c도 노출됐으니 7일 뒤에는 가장 오래전에 본 a가 뽑힌다
    clock.advanceBy(7 * DAY);
    const second = await cancel(userId, (await guarded()).id, 'PRICE_BURDEN');
    expect((await analytics.pickAlternativeMatch(second))?.id).toBe(a.id);
  });

  it('노출 시각이 같은 후보가 여럿이면 주입된 난수로 하나를 고른다', async () => {
    // 같은 후보 쌍 a·b를 두고 난수만 바꾼다. 난수를 무시하면 두 사용자가 같은 후보를 받는다
    const ctx = setup(() => 0);
    const high = createAnalyticsService({
      db: env.DB,
      clock: ctx.clock,
      catalog: ctx.catalog,
      trialTracking: ctx.trialTracking,
      random: () => 0.99,
    });
    const from = await ctx.guarded();
    const a = await ctx.sponsored();
    const b = await ctx.sponsored();
    // 두 후보 모두 두 사용자에게 처음이라 동률이다
    const lowRef = await ctx.cancel(await insertUser(), from.id, 'PRICE_BURDEN');
    const highRef = await ctx.cancel(await insertUser(), from.id, 'PRICE_BURDEN');

    const lowPick = (await ctx.analytics.pickAlternativeMatch(lowRef))?.id;
    const highPick = (await high.pickAlternativeMatch(highRef))?.id;

    expect(new Set([lowPick, highPick])).toEqual(new Set([a.id, b.id]));
  });

  it('배너 노출은 FeaturedEvent 리포트 집계에 ALTERNATIVE_MATCH_BANNER 노출로 잡힌다', async () => {
    const { analytics, guarded, sponsored, cancel } = setup();
    const alt = await sponsored();
    const userId = await insertUser();
    const ref = await cancel(userId, (await guarded()).id, 'LACK_OF_FEATURES');
    await analytics.pickAlternativeMatch(ref);

    const report = await analytics.getChurnSummary(alt.id, '2026-12');

    expect(report.featured.impressions).toBe(1);
  });
});
