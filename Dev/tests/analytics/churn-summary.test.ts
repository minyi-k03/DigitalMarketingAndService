import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createAnalyticsService } from '../../src/worker/modules/analytics';
import type { CatalogItemInput } from '../support/catalog-fixtures';
import { seedItem } from '../support/catalog-seed';
import { buildTrialTracking } from '../support/trial-tracking';
import { insertUser } from '../support/user-seed';

// 2026-12-02 10:00 KST. 체험 7일(버퍼 없음)이면 BillingDate는 2026-12-09다
const START = '2026-12-02T01:00:00.000Z';
const NO_BUFFER = { defaultTrialDays: 7, isGlobalTimeZoneBufferRequired: false } as const;

async function setup() {
  const ctx = buildTrialTracking(START);
  const analytics = createAnalyticsService({
    db: env.DB,
    clock: ctx.clock,
    catalog: ctx.catalog,
    trialTracking: ctx.trialTracking,
  });
  const newItem = (overrides: Partial<CatalogItemInput> = {}) =>
    seedItem(ctx.catalog, 'PUBLISHED', { ...NO_BUFFER, ...overrides });
  const register = async (itemId: string, trialDays?: number) => {
    const userId = await insertUser();
    const record = await ctx.trialTracking.createTrialRecord({
      userId,
      catalogItemId: itemId,
      ...(trialDays !== undefined && { trialDays }),
    });
    return { userId, ref: { userId, trialRecordId: record.id } };
  };
  return { ...ctx, analytics, newItem, register };
}

describe('BA 이탈 분석 리포트 getChurnSummary [S37][T63]', () => {
  it('코호트 기록 수를 분모로 해지 시도율·확정률과 유지·결제 비율을 계산한다', async () => {
    const { analytics, trialTracking, newItem, register } = await setup();
    const item = await newItem();
    await register(item.id); // TRACKING
    const attempted = await register(item.id);
    await trialTracking.startCancelAttempt({ ...attempted.ref, exitReason: 'PRICE_BURDEN' });
    const canceled = await register(item.id);
    await trialTracking.startCancelAttempt({ ...canceled.ref, exitReason: 'COMPLEX_UX' });
    await trialTracking.confirmCancel(canceled.ref);
    const kept = await register(item.id);
    await trialTracking.decideKeep(kept.ref);

    const report = await analytics.getChurnSummary(item.id, '2026-12');

    expect(report).toMatchObject({
      catalogItemId: item.id,
      itemName: item.name,
      serviceCategory: 'OTT',
      month: '2026-12',
      metrics: {
        total: 4,
        cancelAttemptRate: 0.5, // 시도: attempted·canceled
        cancelConfirmedRate: 0.25,
        keptRate: 0.25,
        billedConfirmedRate: 0,
        missedBilledRate: 0,
      },
    });
  });

  it('ExitReason 분포는 응답 수를 분모로 5종을 항상 같은 순서로 돌려준다', async () => {
    const { analytics, trialTracking, newItem, register } = await setup();
    const item = await newItem();
    for (const reason of ['PRICE_BURDEN', 'PRICE_BURDEN', 'COMPLEX_UX'] as const) {
      const voter = await register(item.id);
      await trialTracking.startCancelAttempt({ ...voter.ref, exitReason: reason });
    }
    await register(item.id); // 응답 없음. 분모에 들어가지 않는다

    const { metrics } = await analytics.getChurnSummary(item.id, '2026-12');

    expect(metrics.responseCount).toBe(3);
    expect(metrics.exitReasons).toEqual([
      { reason: 'PRICE_BURDEN', count: 2, share: 2 / 3 },
      { reason: 'LACK_OF_FEATURES', count: 0, share: 0 },
      { reason: 'COMPLEX_UX', count: 1, share: 1 / 3 },
      { reason: 'SHORT_TERM_GOAL_MET', count: 0, share: 0 },
      { reason: 'MOVED_TO_ALTERNATIVE', count: 0, share: 0 },
    ]);
  });

  it('기록이 없는 달은 비율을 0이 아니라 null로 돌려준다', async () => {
    const { analytics, newItem } = await setup();
    const item = await newItem();

    const { metrics } = await analytics.getChurnSummary(item.id, '2026-12');

    expect(metrics.total).toBe(0);
    expect(metrics.cancelAttemptRate).toBeNull();
    expect(metrics.keptRate).toBeNull();
    expect(metrics.responseCount).toBe(0);
    expect(metrics.exitReasons.every((entry) => entry.share === null)).toBe(true);
  });

  it('새 투표가 다시 조회했을 때 반영된다', async () => {
    const { analytics, trialTracking, newItem, register } = await setup();
    const item = await newItem();
    const voter = await register(item.id);
    const before = await analytics.getChurnSummary(item.id, '2026-12');

    await trialTracking.startCancelAttempt({ ...voter.ref, exitReason: 'LACK_OF_FEATURES' });
    const after = await analytics.getChurnSummary(item.id, '2026-12');

    expect(before.metrics.responseCount).toBe(0);
    expect(after.metrics.responseCount).toBe(1);
    expect(after.metrics.cancelAttemptRate).toBe(1);
  });

  it('보이지 않는 항목은 NOT_FOUND, 잘못된 월은 VALIDATION_FAILED다', async () => {
    const { analytics, catalog, newItem } = await setup();
    const submitted = await seedItem(catalog, 'SUBMITTED');
    const item = await newItem();

    await expect(analytics.getChurnSummary(submitted.id, '2026-12')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(analytics.getChurnSummary('없는-id', '2026-12')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    // 0050-01·9999-12는 형식은 맞지만 날짜 변환에서 RangeError(500)가 나던 값이다
    for (const month of ['2026-13', '0050-01', '9999-12']) {
      await expect(analytics.getChurnSummary(item.id, month)).rejects.toMatchObject({
        code: 'VALIDATION_FAILED',
      });
    }
  });

  it('결과에 개인 식별 정보(userId·기록 ID)가 없다 (AGENTS §6)', async () => {
    const { analytics, trialTracking, newItem, register } = await setup();
    const item = await newItem();
    const voter = await register(item.id);
    await trialTracking.startCancelAttempt({ ...voter.ref, exitReason: 'PRICE_BURDEN' });

    const text = JSON.stringify(await analytics.getChurnSummary(item.id, '2026-12'));

    expect(text).not.toContain(voter.userId);
    expect(text).not.toContain(voter.ref.trialRecordId);
    expect(text).not.toMatch(/userId/i);
  });
  // 같은 파일의 D1이 공유되므로 분야 평균 테스트는 서로 다른 분야(DELIVERY·CLOUD·LEARNING)를 쓴다
  describe('같은 분야 평균', () => {
    it('대상 항목을 뺀 같은 serviceCategory 항목들의 기록을 합쳐 계산한다', async () => {
      const { analytics, trialTracking, newItem, register } = await setup();
      const target = await newItem({ serviceCategory: 'DELIVERY' });
      const peerA = await newItem({ serviceCategory: 'DELIVERY' });
      const peerB = await newItem({ serviceCategory: 'DELIVERY' });
      const otherCategory = await newItem({ serviceCategory: 'AI' });
      // 대상 항목의 기록은 평균에 들어가지 않는다
      const mine = await register(target.id);
      await trialTracking.decideKeep(mine.ref);
      // 같은 분야 두 항목: 시도 1건(PRICE_BURDEN) + 유지 1건 + 진행 중 2건
      const attempted = await register(peerA.id);
      await trialTracking.startCancelAttempt({ ...attempted.ref, exitReason: 'PRICE_BURDEN' });
      const kept = await register(peerB.id);
      await trialTracking.decideKeep(kept.ref);
      await register(peerA.id);
      await register(peerB.id);
      // 다른 분야는 평균에 들어가지 않는다
      await register(otherCategory.id);

      const { categoryAverage } = await analytics.getChurnSummary(target.id, '2026-12');

      expect(categoryAverage).toMatchObject({
        itemCount: 2,
        total: 4,
        cancelAttemptRate: 0.25,
        keptRate: 0.25,
        responseCount: 1,
      });
      expect(categoryAverage?.exitReasons[0]).toEqual({
        reason: 'PRICE_BURDEN',
        count: 1,
        share: 1,
      });
    });

    it('같은 분야의 다른 항목에 기록이 없으면 null이다', async () => {
      const { analytics, newItem, register } = await setup();
      const target = await newItem({ serviceCategory: 'CLOUD' });
      await newItem({ serviceCategory: 'CLOUD' }); // 기록 없는 항목
      await register(target.id);

      const { categoryAverage } = await analytics.getChurnSummary(target.id, '2026-12');

      expect(categoryAverage).toBeNull();
    });

    it('개별 항목명·ID를 드러내지 않는다 (SPEC §12 열람 범위)', async () => {
      const { analytics, newItem, register } = await setup();
      const target = await newItem({ serviceCategory: 'LEARNING' });
      const peer = await newItem({ serviceCategory: 'LEARNING' });
      await register(peer.id);

      const text = JSON.stringify(
        (await analytics.getChurnSummary(target.id, '2026-12')).categoryAverage,
      );

      expect(text).not.toContain(peer.name);
      expect(text).not.toContain(peer.id);
    });
  });

  describe('피처드 노출·클릭 수', () => {
    it('그 달(KST)에 기록된 IMPRESSION·CLICK을 센다', async () => {
      const { analytics, clock, newItem } = await setup();
      const sponsored = await newItem({ kind: 'SPONSORED_TRIAL' });
      const [u1, u2] = [await insertUser(), await insertUser()];
      const record = (userId: string, type: 'IMPRESSION' | 'CLICK') =>
        analytics.recordFeaturedEvent({
          userId,
          catalogItemId: sponsored.id,
          placement: 'LOUNGE',
          type,
        });
      await record(u1, 'IMPRESSION');
      await record(u2, 'IMPRESSION');
      await record(u1, 'CLICK');
      await record(u1, 'CLICK');
      // 다음 달(KST 2027-01-01 00:00 = UTC 12-31 15:00)의 이벤트는 12월에 들어가지 않는다
      clock.set('2026-12-31T15:00:00.000Z');
      await record(u1, 'IMPRESSION');

      const december = await analytics.getChurnSummary(sponsored.id, '2026-12');
      const january = await analytics.getChurnSummary(sponsored.id, '2027-01');

      expect(december.featured).toEqual({ impressions: 2, clicks: 2 });
      expect(january.featured).toEqual({ impressions: 1, clicks: 0 });
    });

    it('이벤트가 없는 항목(방어 대상 서비스 포함)은 0이다', async () => {
      const { analytics, newItem } = await setup();
      const guarded = await newItem();

      const { featured } = await analytics.getChurnSummary(guarded.id, '2026-12');

      expect(featured).toEqual({ impressions: 0, clicks: 0 });
    });
  });
});
