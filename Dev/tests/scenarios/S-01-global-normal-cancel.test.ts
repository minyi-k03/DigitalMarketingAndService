import { beforeEach, describe, expect, it } from 'vitest';
import { exitPollResponsesOf, slotsOf } from '../support/trial-state-seed';
import {
  call,
  clearTrialRecords,
  dispatchAt,
  registerViaApi,
  sentSummary,
  startScenario,
  trialViaApi,
} from './scenario-app';

beforeEach(clearTrialRecords);

// 2026-11-02 10:00 KST 등록(글로벌, 30일): billingDate 12-02, safeEndDate 12-01
const D3_AT = '2026-11-28T01:00:00.000Z'; // safeEndDate - 3일 10:00 KST
const D1_AT = '2026-11-30T01:00:00.000Z'; // safeEndDate - 1일 10:00 KST

describe('S-01 글로벌 항목 정상 해지 [S8][S13][S16][S20][S26][S-01][T33]', () => {
  it('등록 → D-3 알림 → 브릿지 → 사유 선택 → D-1 해지 확인 알림 → 해지 완료 확정까지 이어진다', async () => {
    const { built, cookie, item } = await startScenario();

    // 경로 A: 1회 클릭 등록
    const record = await registerViaApi(built, cookie, { catalogItemId: item.id });
    expect(record).toMatchObject({
      status: 'TRACKING',
      startDate: '2026-11-02',
      bufferApplied: true,
      billingDate: '2026-12-02',
      safeEndDate: '2026-12-01',
      savedAmount: null,
    });
    expect((await slotsOf(record.id)).map((s) => [s.slot, s.sendAt, s.status])).toEqual([
      ['D3', D3_AT, 'PENDING'],
      ['D1', D1_AT, 'PENDING'],
    ]);

    // D-3 슬롯 전에는 아무것도 보내지 않고, 슬롯 시각의 Cron이 ESCAPE_ALERT를 1회 보낸다
    await dispatchAt(built, '2026-11-28T00:59:00.000Z');
    expect(built.sender.calls).toEqual([]);
    await dispatchAt(built, D3_AT);
    await dispatchAt(built, D3_AT); // 겹친 Cron 실행
    expect(sentSummary(built)).toEqual([
      { kind: 'ESCAPE_ALERT', slot: 'D3', variant: 'REGULAR', link: `/bridge/${record.id}` },
    ]);

    // 알림 링크로 브릿지 진입: 사유 버튼 5개, 직링크는 아직 없다
    const bridge = await call(built, cookie, 'GET', `/api/trials/${record.id}/bridge`);
    expect(bridge.status).toBe(200);
    const bridgeBody = (await bridge.json()) as Record<string, unknown>;
    expect(bridgeBody).toMatchObject({ mode: 'POLL', trialRecordId: record.id });
    expect(bridgeBody.exitReasons).toHaveLength(5);
    expect(bridgeBody).not.toHaveProperty('escapeLink');

    // 사유 1회 클릭: CANCEL_ATTEMPTED + ExitPollResponse 1건 + 직링크
    const attempt = await call(built, cookie, 'POST', `/api/trials/${record.id}/cancel-attempts`, {
      exitReason: 'PRICE_BURDEN',
    });
    expect(attempt.status).toBe(200);
    expect(await attempt.json()).toMatchObject({ escapeLink: 'https://example.com/cancel' });
    expect(await trialViaApi(built, cookie, record.id)).toMatchObject({
      status: 'CANCEL_ATTEMPTED',
      exitReason: 'PRICE_BURDEN',
    });
    expect(await exitPollResponsesOf(record.id)).toMatchObject([{ reason: 'PRICE_BURDEN' }]);
    // D-1 슬롯이 해지 확인 알림으로 교체된다
    expect(
      (await slotsOf(record.id)).filter((s) => s.status === 'PENDING').map((s) => [s.kind, s.slot]),
    ).toEqual([['CANCEL_CONFIRM_CHECK', 'D1_CONFIRM']]);

    // D-1 10:00 KST에 해지 확인 알림
    await dispatchAt(built, D1_AT);
    expect(sentSummary(built).slice(1)).toEqual([
      {
        kind: 'CANCEL_CONFIRM_CHECK',
        slot: 'D1_CONFIRM',
        variant: 'REGULAR',
        link: `/bridge/${record.id}`, // architecture §5.6: BILLING_CHECK만 /trials/{id}
      },
    ]);

    // 해지 완료 확정: 방어 금액(savedAmount) = 월 요금, 이후 예약 알림 없음
    const confirmed = await call(built, cookie, 'POST', `/api/trials/${record.id}/confirm-cancel`);
    expect(confirmed.status).toBe(200);
    expect(await confirmed.json()).toMatchObject({
      status: 'CANCELED_CONFIRMED',
      savedAmount: 9900,
    });
    expect((await slotsOf(record.id)).filter((s) => s.status === 'PENDING')).toEqual([]);
    expect(await exitPollResponsesOf(record.id)).toHaveLength(1);

    await dispatchAt(built, '2026-12-03T01:00:00.000Z');
    expect(built.sender.calls).toHaveLength(2);
  });
});
