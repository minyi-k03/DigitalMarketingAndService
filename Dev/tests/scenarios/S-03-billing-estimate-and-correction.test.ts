import { beforeEach, describe, expect, it } from 'vitest';
import { slotsOf } from '../support/trial-state-seed';
import {
  batchAt,
  call,
  clearTrialRecords,
  dispatchAt,
  registerViaApi,
  sentSummary,
  startScenario,
  trialViaApi,
} from './scenario-app';

beforeEach(clearTrialRecords);

// 2026-11-02 등록(글로벌, 30일): billingDate 12-02, safeEndDate 12-01
const BEFORE_BATCH = '2026-12-02T14:59:00.000Z'; // billingDate 23:59 KST: 아직 결제 예정일 당일
const BATCH_AT = '2026-12-02T15:10:00.000Z'; // billingDate 다음 날 00:10 KST (UTC 날짜는 아직 12-02)
const BILLING_CHECK_AT = '2026-12-03T01:00:00.000Z'; // 같은 날 10:00 KST

describe('S-03 결제 추정과 정정 [S31][S32][S-03][T33]', () => {
  it('BillingDate 경과 → 00:10 배치 MISSED_BILLED → 10:00 BILLING_CHECK 1회 → "결제됐어요" → 환불 템플릿', async () => {
    const { built, cookie, item, relogin } = await startScenario();
    const record = await registerViaApi(built, cookie, { catalogItemId: item.id });

    // 결제 예정일 당일 끝까지는 배치가 상태를 바꾸지 않는다
    await batchAt(built, BEFORE_BATCH);
    // 로그인 뒤 30일이 지나 세션이 만료됐으므로 알림 링크로 들어와 다시 로그인한다
    const session = await relogin();
    expect(await trialViaApi(built, session, record.id)).toMatchObject({ status: 'TRACKING' });

    // 다음 날 00:10 KST 배치: MISSED_BILLED, 남은 알림 취소, BILLING_CHECK 예약. 이 시각에는 보내지 않는다
    await batchAt(built, BATCH_AT);
    await batchAt(built, BATCH_AT); // 배치 재실행은 결과가 같다
    expect(await trialViaApi(built, session, record.id)).toMatchObject({ status: 'MISSED_BILLED' });
    await dispatchAt(built, BATCH_AT);
    expect(built.sender.calls).toEqual([]);
    expect(
      (await slotsOf(record.id))
        .filter((s) => s.status === 'PENDING')
        .map((s) => [s.kind, s.sendAt]),
    ).toEqual([['BILLING_CHECK', BILLING_CHECK_AT]]);

    // 같은 날 10:00 KST에 BILLING_CHECK 1회 (겹친 Cron에도 1회)
    await dispatchAt(built, BILLING_CHECK_AT);
    await dispatchAt(built, BILLING_CHECK_AT);
    expect(sentSummary(built)).toEqual([
      {
        kind: 'BILLING_CHECK',
        slot: 'BILLING_CHECK',
        variant: 'REGULAR',
        link: `/trials/${record.id}`,
      },
    ]);

    // 안내 모드 브릿지(직링크 있음)와 정정 '결제됐어요'
    const bridge = await call(built, session, 'GET', `/api/trials/${record.id}/bridge`);
    expect(await bridge.json()).toMatchObject({
      mode: 'GUIDE_ONLY',
      escapeLink: 'https://example.com/cancel',
    });
    const resolved = await call(
      built,
      session,
      'POST',
      `/api/trials/${record.id}/billing-resolution`,
      {
        resolution: 'BILLED',
      },
    );
    expect(resolved.status).toBe(200);
    expect(await resolved.json()).toMatchObject({ status: 'BILLED_CONFIRMED', savedAmount: null });

    // 환불 템플릿: 서비스명·시작일·고객센터는 채우고 실제 결제일은 빈칸
    const refund = await call(built, session, 'GET', `/api/trials/${record.id}/refund-template`);
    expect(refund.status).toBe(200);
    const template = (await refund.json()) as {
      ko: string;
      en: string;
      referenceBillingDate: string;
    };
    expect(template.ko).toContain(`- 서비스명: ${item.name}`);
    expect(template.ko).toContain('- 체험 시작일: 2026-11-02');
    expect(template.ko).toContain('help@example.com');
    expect(template.ko).toContain('- 실제 결제일: [    ]');
    expect(template.en).toContain('Support email: help@example.com');
    expect(template.referenceBillingDate).toBe('2026-12-02');
  });
});
