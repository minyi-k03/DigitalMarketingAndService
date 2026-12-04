import { beforeEach, describe, expect, it } from 'vitest';
import { slotsOf } from '../support/trial-state-seed';
import {
  call,
  clearTrialRecords,
  dispatchAt,
  registerViaApi,
  sentSummary,
  startScenario,
} from './scenario-app';

beforeEach(clearTrialRecords);

describe('S-05 기록 수정 후 재예약 [S42][S-05][T33]', () => {
  it('startDate를 고치면 날짜를 다시 계산하고 미발송 알림을 취소한 뒤 새 날짜 기준으로 다시 예약한다', async () => {
    const { built, cookie, item } = await startScenario();
    const record = await registerViaApi(built, cookie, { catalogItemId: item.id });
    // 처음 예약: safeEndDate 12-01 기준 D3 11-28, D1 11-30 (10:00 KST)
    expect((await slotsOf(record.id)).map((s) => [s.slot, s.sendAt, s.status])).toEqual([
      ['D3', '2026-11-28T01:00:00.000Z', 'PENDING'],
      ['D1', '2026-11-30T01:00:00.000Z', 'PENDING'],
    ]);

    const edited = await call(built, cookie, 'PATCH', `/api/trials/${record.id}`, {
      startDate: '2026-10-30',
    });

    expect(edited.status).toBe(200);
    // 10-30 + 30일 = 결제 예정일 11-29, 안전 만료일 11-28
    expect(await edited.json()).toMatchObject({
      status: 'TRACKING',
      startDate: '2026-10-30',
      trialDays: 30,
      billingDate: '2026-11-29',
      safeEndDate: '2026-11-28',
    });
    const slots = await slotsOf(record.id);
    expect(
      slots.filter((s) => s.status === 'CANCELED').map((s) => [s.slot, s.safeEndDate]),
    ).toEqual([
      ['D3', '2026-12-01'],
      ['D1', '2026-12-01'],
    ]);
    expect(
      slots.filter((s) => s.status === 'PENDING').map((s) => [s.slot, s.safeEndDate, s.sendAt]),
    ).toEqual([
      ['D3', '2026-11-28', '2026-11-25T01:00:00.000Z'],
      ['D1', '2026-11-28', '2026-11-27T01:00:00.000Z'],
    ]);

    // Cron은 새 날짜의 슬롯 시각에 보내고, 옛 슬롯 시각에는 보내지 않는다
    await dispatchAt(built, '2026-11-25T01:00:00.000Z');
    await dispatchAt(built, '2026-11-27T01:00:00.000Z');
    await dispatchAt(built, '2026-11-28T01:00:00.000Z'); // 옛 D3 시각
    await dispatchAt(built, '2026-11-30T01:00:00.000Z'); // 옛 D1 시각
    expect(sentSummary(built)).toEqual([
      { kind: 'ESCAPE_ALERT', slot: 'D3', variant: 'REGULAR', link: `/bridge/${record.id}` },
      { kind: 'ESCAPE_ALERT', slot: 'D1', variant: 'REGULAR', link: `/bridge/${record.id}` },
    ]);
  });
});
