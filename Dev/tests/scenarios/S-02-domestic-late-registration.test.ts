import { beforeEach, describe, expect, it } from 'vitest';
import { slotsOf } from '../support/trial-state-seed';
import {
  clearTrialRecords,
  dispatchAt,
  registerViaApi,
  sentSummary,
  startScenario,
} from './scenario-app';

beforeEach(clearTrialRecords);

describe('S-02 국내 항목 늦은 등록 [S15][S13][S-02][T33]', () => {
  it('startDate = 오늘 - trialDays로 등록하면 결제 예정일이 오늘이고 ESCAPE_ALERT를 즉시 1회만 보낸다', async () => {
    // 오늘 2026-11-02(KST). 30일 전 10-03에 시작했다면 결제 예정일은 오늘이다
    const { built, cookie, item } = await startScenario({ isGlobalTimeZoneBufferRequired: false });

    const record = await registerViaApi(built, cookie, {
      catalogItemId: item.id,
      startDate: '2026-10-03',
    });
    expect(record).toMatchObject({
      status: 'TRACKING',
      bufferApplied: false,
      billingDate: '2026-11-02',
      safeEndDate: '2026-11-02',
    });
    // 정규 슬롯(D3·D1)은 이미 지나 만들지 않고 늦은 등록 슬롯만 즉시 저장한다
    expect((await slotsOf(record.id)).map((s) => [s.slot, s.variant, s.status])).toEqual([
      ['LATE_REGISTRATION', 'LATE_BILLING_DAY', 'PENDING'],
    ]);

    // 등록 직후 도는 Cron(같은 시각)이 '오늘 결제될 수 있어요' 문구의 알림을 보낸다
    await dispatchAt(built, '2026-11-02T01:00:00.000Z');
    await dispatchAt(built, '2026-11-02T01:10:00.000Z'); // 다음 회차는 다시 보내지 않는다
    expect(sentSummary(built)).toEqual([
      {
        kind: 'ESCAPE_ALERT',
        slot: 'LATE_REGISTRATION',
        variant: 'LATE_BILLING_DAY',
        link: `/bridge/${record.id}`,
      },
    ]);
    // 한글 문구('오늘 … 결제될 수 있어요')는 이 템플릿 키로 어댑터가 고르며, 키→문구 매핑은 tests/adapters/kakao-memo.test.ts가 검증한다
    expect(built.sender.calls[0]?.notification.templateKey).toBe(
      'ESCAPE_ALERT.LATE_BILLING_DAY.RETAIN_UNTIL_END',
    );
    expect(built.sender.calls[0]?.notification.catalogItemName).toBe(item.name);
  });
});
