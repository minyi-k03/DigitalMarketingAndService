import { describe, expect, it } from 'vitest';
import { trialStub } from '../../src/web/trials/stub';
import type { TrialStatus } from '../../src/web/trials/labels';

function stub(status: TrialStatus, dDayLabel: string | null, savedAmount: number | null = null) {
  return trialStub({ status, dDayLabel, savedAmount });
}

describe('티켓 스텁 내용 [T27][S41]', () => {
  it('D-n은 숫자로 크게 쓰고 3일 이하이면 강조한다', () => {
    expect(stub('TRACKING', 'D-8')).toEqual({
      label: 'D-8',
      numeral: true,
      caption: '안전 만료까지',
      tone: 'plain',
    });
    expect(stub('TRACKING', 'D-3').tone).toBe('hot');
    expect(stub('CANCEL_ATTEMPTED', 'D-1').tone).toBe('hot');
  });

  it('D-Day는 오늘이 안전 만료일이라고 알리고 강조한다', () => {
    expect(stub('TRACKING', 'D-Day')).toEqual({
      label: 'D-Day',
      numeral: true,
      caption: '오늘이 안전 만료일',
      tone: 'hot',
    });
  });

  it('글로벌 항목의 마지막 하루(결제 예정일)는 경보로 표시한다', () => {
    expect(stub('TRACKING', '결제 예정일')).toEqual({
      label: '오늘 결제',
      numeral: false,
      caption: '결제 예정일이에요',
      tone: 'alarm',
    });
  });

  it('결제 확인이 필요한 기록은 경보로 표시한다', () => {
    expect(stub('MISSED_BILLED', null)).toEqual({
      label: '확인 필요',
      numeral: false,
      caption: '결제 예정일이 지났어요',
      tone: 'alarm',
    });
  });

  it('해지 완료는 지킨 금액을 함께 쓴다. 0원과 없음을 구분한다', () => {
    expect(stub('CANCELED_CONFIRMED', null, 9900)).toEqual({
      label: '해지 완료',
      numeral: false,
      caption: '9,900원 지켰어요',
      tone: 'quiet',
    });
    expect(stub('CANCELED_CONFIRMED', null, 0).caption).toBe('0원 지켰어요');
    expect(stub('CANCELED_CONFIRMED', null, null).caption).toBe('안전 만료일 뒤 확정');
  });

  it('끝난 기록은 상태 이름을 조용히 쓴다', () => {
    expect(stub('KEPT', null)).toMatchObject({ label: '계속 이용', tone: 'quiet' });
    expect(stub('VOIDED', null)).toMatchObject({ label: '등록 취소', tone: 'quiet' });
    expect(stub('BILLED_CONFIRMED', null)).toMatchObject({ label: '결제됨', tone: 'quiet' });
  });

  it('추적 중인데 표기가 없으면(결제 예정일이 막 지남) 경보로 표시한다', () => {
    expect(stub('TRACKING', null)).toMatchObject({ label: '확인 필요', tone: 'alarm' });
  });
});
