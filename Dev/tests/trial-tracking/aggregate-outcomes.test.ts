import { describe, expect, it } from 'vitest';
import { seedItem } from '../support/catalog-seed';
import { buildTrialTracking } from '../support/trial-tracking';
import { forceMissedBilled } from '../support/trial-state-seed';
import { insertUser } from '../support/user-seed';

// 2026-12-02 10:00 KST. 체험 7일(버퍼 없음)이면 BillingDate는 2026-12-09다
const START = '2026-12-02T01:00:00.000Z';

async function setup() {
  const ctx = buildTrialTracking(START);
  const item = await seedItem(ctx.catalog, 'PUBLISHED', {
    defaultTrialDays: 7,
    isGlobalTimeZoneBufferRequired: false,
  });
  /** 새 사용자가 `item`을 등록한다. 기본은 12월 코호트(BillingDate 12/09) */
  const register = async (target = item, overrides: { trialDays?: number } = {}) => {
    const userId = await insertUser();
    const record = await ctx.trialTracking.createTrialRecord({
      userId,
      catalogItemId: target.id,
      ...overrides,
    });
    return { userId, ref: { userId, trialRecordId: record.id } };
  };
  return { ...ctx, item, register };
}

const ZERO_REASONS = {
  PRICE_BURDEN: 0,
  LACK_OF_FEATURES: 0,
  COMPLEX_UX: 0,
  SHORT_TERM_GOAL_MET: 0,
  MOVED_TO_ALTERNATIVE: 0,
};

describe('TT 이탈 집계 aggregateTrialOutcomes [S37][T63]', () => {
  it('BillingDate가 그 달인 기록을 상태별로 세고 ExitReason 분포를 만든다', async () => {
    const { trialTracking, item, register } = await setup();
    await register();
    const attempted = await register();
    await trialTracking.startCancelAttempt({ ...attempted.ref, exitReason: 'PRICE_BURDEN' });
    const canceled = await register();
    await trialTracking.startCancelAttempt({ ...canceled.ref, exitReason: 'COMPLEX_UX' });
    await trialTracking.confirmCancel(canceled.ref);
    const kept = await register();
    await trialTracking.decideKeep(kept.ref);

    const result = await trialTracking.aggregateTrialOutcomes({
      catalogItemIds: [item.id],
      month: '2026-12',
    });

    expect(result).toEqual({
      total: 4,
      statusCounts: {
        TRACKING: 1,
        CANCEL_ATTEMPTED: 1,
        CANCELED_CONFIRMED: 1,
        KEPT: 1,
        MISSED_BILLED: 0,
        BILLED_CONFIRMED: 0,
      },
      cancelAttempted: 2,
      exitReasons: { ...ZERO_REASONS, PRICE_BURDEN: 1, COMPLEX_UX: 1 },
    });
  });

  it('VOIDED 기록은 모든 지표에서 제외한다', async () => {
    const { trialTracking, item, register } = await setup();
    const voided = await register();
    await trialTracking.voidTrialRecord(voided.ref);
    await register();

    const result = await trialTracking.aggregateTrialOutcomes({
      catalogItemIds: [item.id],
      month: '2026-12',
    });

    expect(result.total).toBe(1);
    expect(result.statusCounts.TRACKING).toBe(1);
  });

  it('BillingDate가 다른 달인 기록과 다른 항목의 기록은 세지 않는다', async () => {
    const { trialTracking, catalog, item, register } = await setup();
    const other = await seedItem(catalog, 'PUBLISHED', {
      defaultTrialDays: 7,
      isGlobalTimeZoneBufferRequired: false,
    });
    await register(item, { trialDays: 40 }); // BillingDate 2027-01-11
    await register(other);

    const december = await trialTracking.aggregateTrialOutcomes({
      catalogItemIds: [item.id],
      month: '2026-12',
    });
    const january = await trialTracking.aggregateTrialOutcomes({
      catalogItemIds: [item.id],
      month: '2027-01',
    });

    expect(december.total).toBe(0);
    expect(january.total).toBe(1);
  });

  it('여러 항목 ID를 주면 합산하고, 빈 목록이면 0으로 채운 결과를 돌려준다', async () => {
    const { trialTracking, catalog, item, register } = await setup();
    const other = await seedItem(catalog, 'PUBLISHED', {
      defaultTrialDays: 7,
      isGlobalTimeZoneBufferRequired: false,
    });
    await register(item);
    await register(other);

    const both = await trialTracking.aggregateTrialOutcomes({
      catalogItemIds: [item.id, other.id],
      month: '2026-12',
    });
    const none = await trialTracking.aggregateTrialOutcomes({ catalogItemIds: [], month: '2026-12' });

    expect(both.total).toBe(2);
    expect(none).toEqual({
      total: 0,
      statusCounts: {
        TRACKING: 0,
        CANCEL_ATTEMPTED: 0,
        CANCELED_CONFIRMED: 0,
        KEPT: 0,
        MISSED_BILLED: 0,
        BILLED_CONFIRMED: 0,
      },
      cancelAttempted: 0,
      exitReasons: ZERO_REASONS,
    });
  });

  it('항목 ID가 50개를 넘어 나눠 조회해도 모두 합산하고, 같은 ID는 한 번만 센다', async () => {
    const { trialTracking, catalog, item, register } = await setup();
    const other = await seedItem(catalog, 'PUBLISHED', {
      defaultTrialDays: 7,
      isGlobalTimeZoneBufferRequired: false,
    });
    await register(item);
    await register(other);
    // 기록이 없는 ID 59개를 사이에 넣어 `other`가 두 번째 묶음(51번째 이후)에 들어가게 한다
    const filler = Array.from({ length: 59 }, (_, i) => `없는-항목-${i}`);

    const chunked = await trialTracking.aggregateTrialOutcomes({
      catalogItemIds: [item.id, ...filler, other.id],
      month: '2026-12',
    });
    const duplicated = await trialTracking.aggregateTrialOutcomes({
      catalogItemIds: [item.id, item.id, item.id],
      month: '2026-12',
    });

    expect(chunked.total).toBe(2);
    expect(duplicated.total).toBe(1);
  });

  it('새 투표가 다시 조회했을 때 반영된다', async () => {
    const { trialTracking, item, register } = await setup();
    const voter = await register();
    const query = { catalogItemIds: [item.id], month: '2026-12' };
    const before = await trialTracking.aggregateTrialOutcomes(query);

    await trialTracking.startCancelAttempt({ ...voter.ref, exitReason: 'LACK_OF_FEATURES' });
    const after = await trialTracking.aggregateTrialOutcomes(query);

    expect(before.exitReasons.LACK_OF_FEATURES).toBe(0);
    expect(after.exitReasons.LACK_OF_FEATURES).toBe(1);
    expect(after.cancelAttempted).toBe(1);
  });

  it('결제 확인 정정을 기다리는 MISSED_BILLED와 BILLED_CONFIRMED를 따로 센다', async () => {
    const { trialTracking, item, register } = await setup();
    const missed = await register();
    const billed = await register();
    await forceMissedBilled(missed.ref.trialRecordId, '2026-12-10T00:00:00.000Z');
    await forceMissedBilled(billed.ref.trialRecordId, '2026-12-10T00:00:00.000Z');
    await trialTracking.resolveMissedBilling({ ...billed.ref, resolution: 'BILLED' });

    const result = await trialTracking.aggregateTrialOutcomes({
      catalogItemIds: [item.id],
      month: '2026-12',
    });

    expect(result.statusCounts.MISSED_BILLED).toBe(1);
    expect(result.statusCounts.BILLED_CONFIRMED).toBe(1);
  });

  it('결과에 개인 식별 정보가 없다 (AGENTS §6)', async () => {
    const { trialTracking, item, register } = await setup();
    const voter = await register();
    await trialTracking.startCancelAttempt({ ...voter.ref, exitReason: 'PRICE_BURDEN' });

    const result = await trialTracking.aggregateTrialOutcomes({
      catalogItemIds: [item.id],
      month: '2026-12',
    });

    const text = JSON.stringify(result);
    expect(text).not.toContain(voter.userId);
    expect(text).not.toContain(voter.ref.trialRecordId);
  });

  it('월 형식이 YYYY-MM이 아니거나 2000~2099년 밖이면 VALIDATION_FAILED다', async () => {
    const { trialTracking, item } = await setup();

    for (const month of ['2026-13', '2026-1', '202612', '2026-12-01', '', '0050-01', '9999-12']) {
      await expect(
        trialTracking.aggregateTrialOutcomes({ catalogItemIds: [item.id], month }),
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    }
  });
});
