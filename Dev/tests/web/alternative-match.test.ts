import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import {
  alternativeMatchQueryKey,
  dismissAlternativeMatch,
  shouldRequestAlternativeMatch,
} from '../../src/web/trials/alternative-match';

const HOUR = 60 * 60 * 1000;
const confirmedAt = '2026-12-02T01:00:00.000Z';
const record = (overrides = {}) => ({
  status: 'CANCELED_CONFIRMED' as const,
  exitReason: 'PRICE_BURDEN' as const,
  confirmedAt,
  ...overrides,
});
const at = (ms: number) => new Date(Date.parse(confirmedAt) + ms);

describe('대안 매칭 배너를 요청할 기록인가 [S33][T62]', () => {
  it('해지 확정 후 24시간 안의 CANCELED_CONFIRMED 기록이면 요청한다', () => {
    expect(shouldRequestAlternativeMatch(record(), at(0))).toBe(true);
    expect(shouldRequestAlternativeMatch(record(), at(24 * HOUR))).toBe(true);
  });

  it('24시간이 지나면 요청하지 않는다', () => {
    expect(shouldRequestAlternativeMatch(record(), at(24 * HOUR + 1))).toBe(false);
  });

  it('CANCELED_CONFIRMED가 아니면 요청하지 않는다', () => {
    for (const status of ['TRACKING', 'CANCEL_ATTEMPTED', 'KEPT', 'BILLED_CONFIRMED'] as const) {
      expect(shouldRequestAlternativeMatch(record({ status }), at(0))).toBe(false);
    }
  });

  it('SHORT_TERM_GOAL_MET이거나 사유·확정 시각이 없으면 요청하지 않는다', () => {
    expect(
      shouldRequestAlternativeMatch(record({ exitReason: 'SHORT_TERM_GOAL_MET' }), at(0)),
    ).toBe(false);
    expect(shouldRequestAlternativeMatch(record({ exitReason: undefined }), at(0))).toBe(false);
    expect(shouldRequestAlternativeMatch(record({ confirmedAt: undefined }), at(0))).toBe(false);
  });

  it('기기 시계가 서버보다 늦어 확정 시각이 미래로 보여도 요청한다 (서버가 최종 판정)', () => {
    expect(shouldRequestAlternativeMatch(record(), at(-HOUR))).toBe(true);
  });
});

describe('대안 매칭 배너 닫기 [S33][T62]', () => {
  it('닫으면 그 기록의 배너 결과를 비워 화면을 다시 열어도 배너가 없다', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(alternativeMatchQueryKey('t1'), { id: 'alt' });
    queryClient.setQueryData(alternativeMatchQueryKey('t2'), { id: 'other' });

    dismissAlternativeMatch(queryClient, 't1');

    expect(queryClient.getQueryData(alternativeMatchQueryKey('t1'))).toBeNull();
    expect(queryClient.getQueryData(alternativeMatchQueryKey('t2'))).toEqual({ id: 'other' });
  });
});
