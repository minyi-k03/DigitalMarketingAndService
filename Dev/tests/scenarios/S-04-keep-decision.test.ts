import { beforeEach, describe, expect, it } from 'vitest';
import { slotsOf } from '../support/trial-state-seed';
import {
  batchAt,
  call,
  clearTrialRecords,
  dispatchAt,
  registerViaApi,
  startScenario,
  trialViaApi,
} from './scenario-app';

beforeEach(clearTrialRecords);

describe('S-04 유지 결정 [S29][S-04][T33]', () => {
  it("TRACKING 기록에서 '계속 쓸래요'를 고르면 KEPT가 되고 예약 알림이 모두 취소되며 이후 Cron은 보내지 않는다", async () => {
    const { built, cookie, item, relogin } = await startScenario();
    const record = await registerViaApi(built, cookie, { catalogItemId: item.id });
    expect((await slotsOf(record.id)).filter((s) => s.status === 'PENDING')).toHaveLength(2);

    const kept = await call(built, cookie, 'POST', `/api/trials/${record.id}/keep`);

    expect(kept.status).toBe(200);
    expect(await kept.json()).toMatchObject({ status: 'KEPT', savedAmount: null });
    expect((await slotsOf(record.id)).map((s) => [s.slot, s.status])).toEqual([
      ['D3', 'CANCELED'],
      ['D1', 'CANCELED'],
    ]);

    // D-3·D-1 슬롯 시각과 결제 이후 배치가 지나도 알림은 없고 상태는 그대로다
    await dispatchAt(built, '2026-11-28T01:00:00.000Z');
    await dispatchAt(built, '2026-11-30T01:00:00.000Z');
    await batchAt(built, '2026-12-02T15:10:00.000Z');
    await dispatchAt(built, '2026-12-03T01:00:00.000Z');
    expect(built.sender.calls).toEqual([]);
    expect(await trialViaApi(built, await relogin(), record.id)).toMatchObject({
      status: 'KEPT',
      savedAmount: null,
    });
  });
});
