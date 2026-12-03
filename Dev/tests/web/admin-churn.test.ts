import { describe, expect, it } from 'vitest';
import type { components } from '../../src/shared/api-types';
import {
  churnSearch,
  clickRateLabel,
  deltaLabel,
  exitReasonRows,
  isReportableItem,
  kstClockLabel,
  metricRows,
  monthLabel,
  monthOptions,
  parseChurnSearch,
  percentLabel,
} from '../../src/web/admin/churn';

type ChurnReport = components['schemas']['ChurnReport'];
type Metrics = components['schemas']['ChurnMetrics'];

const REASONS = [
  'PRICE_BURDEN',
  'LACK_OF_FEATURES',
  'COMPLEX_UX',
  'SHORT_TERM_GOAL_MET',
  'MOVED_TO_ALTERNATIVE',
] as const;

function metrics(overrides: Partial<Metrics> = {}, counts: number[] = [0, 0, 0, 0, 0]): Metrics {
  const responses = counts.reduce((a, b) => a + b, 0);
  return {
    total: 4,
    cancelAttemptRate: 0.5,
    cancelConfirmedRate: 0.25,
    keptRate: 0.25,
    billedConfirmedRate: 0,
    missedBilledRate: 0,
    responseCount: responses,
    exitReasons: REASONS.map((reason, i) => ({
      reason,
      count: counts[i] ?? 0,
      share: responses === 0 ? null : (counts[i] ?? 0) / responses,
    })),
    ...overrides,
  };
}

const report = (overrides: Partial<ChurnReport> = {}): ChurnReport => ({
  catalogItemId: 'item-1',
  itemName: '시연용 OTT',
  serviceCategory: 'OTT',
  month: '2026-12',
  metrics: metrics({}, [2, 0, 1, 0, 0]),
  categoryAverage: null,
  featured: { impressions: 0, clicks: 0 },
  ...overrides,
});

describe('관리 콘솔 이탈 분석 표기 [S37][T63]', () => {
  it.each([
    [0.5, '50%'],
    [1 / 3, '33%'],
    [2 / 3, '67%'],
    [0, '0%'],
    [1, '100%'],
    [null, '—'],
  ])('percentLabel(%s) = %s', (rate, label) => {
    expect(percentLabel(rate)).toBe(label);
  });

  it.each([
    [0.5, 0.25, '+25%p'],
    [0.25, 0.5, '-25%p'],
    [0.25, 0.25, '0%p'],
    [0.3, null, '—'],
    [null, 0.3, '—'],
  ])('deltaLabel(%s, %s) = %s', (own, avg, label) => {
    expect(deltaLabel(own, avg)).toBe(label);
  });

  it('마지막 조회 시각은 KST 시:분:초다(UTC 전날 구간 포함)', () => {
    // 2026-12-02 00:05:09 KST = 2026-12-01 15:05:09 UTC
    expect(kstClockLabel(Date.UTC(2026, 11, 1, 15, 5, 9))).toBe('00:05:09');
    expect(kstClockLabel(Date.UTC(2026, 11, 2, 1, 0, 0))).toBe('10:00:00');
  });

  it('클릭률은 노출이 없으면 계산하지 않는다', () => {
    expect(clickRateLabel(0, 0)).toBe('—');
    expect(clickRateLabel(8, 2)).toBe('25%');
  });
});

describe('관리 콘솔 이탈 분석 월 선택 [T63]', () => {
  it('이번 달 다음 달부터 11개월 전까지 최신순 13개를 준다(연 경계 포함)', () => {
    const options = monthOptions('2026-12');

    expect(options).toHaveLength(13);
    expect(options[0]).toBe('2027-01');
    expect(options[1]).toBe('2026-12');
    expect(options[12]).toBe('2026-01');
    expect(monthOptions('2027-02')[3]).toBe('2026-12');
  });

  it('월 표기는 연·월 한글이다', () => {
    expect(monthLabel('2026-12')).toBe('2026년 12월');
    expect(monthLabel('2026-01')).toBe('2026년 1월');
  });

  it('주소의 항목·월을 읽고, 월이 올바르지 않으면 이번 달로 대신한다', () => {
    expect(parseChurnSearch('?item=abc&month=2026-11', '2026-12')).toEqual({
      catalogItemId: 'abc',
      month: '2026-11',
    });
    expect(parseChurnSearch('?month=2026-13', '2026-12')).toEqual({
      catalogItemId: null,
      month: '2026-12',
    });
    // 서버가 400으로 거절하는 범위 밖 연도도 이번 달로 대신한다
    expect(parseChurnSearch('?month=0050-01', '2026-12').month).toBe('2026-12');
    expect(parseChurnSearch('', '2026-12')).toEqual({ catalogItemId: null, month: '2026-12' });
  });

  it('주소 문자열을 만들 때 항목이 없으면 월만 담고 ID는 인코딩한다', () => {
    expect(churnSearch({ catalogItemId: null, month: '2026-12' })).toBe('?month=2026-12');
    expect(churnSearch({ catalogItemId: 'a b', month: '2026-12' })).toBe(
      '?item=a%20b&month=2026-12',
    );
  });
});

describe('관리 콘솔 이탈 분석 지표 행 [T63]', () => {
  it('보이지 않는 게시 상태의 항목은 리포트 대상이 아니다', () => {
    expect(isReportableItem('PUBLISHED')).toBe(true);
    expect(isReportableItem('UNPUBLISHED')).toBe(true);
    expect(isReportableItem('SUBMITTED')).toBe(false);
    expect(isReportableItem('REJECTED')).toBe(false);
  });

  it('지표 5개를 이 서비스·분야 평균·차이로 보여 준다', () => {
    const rows = metricRows(
      report({
        categoryAverage: {
          ...metrics({ cancelAttemptRate: 0.25, cancelConfirmedRate: null }),
          itemCount: 2,
        },
      }),
    );

    expect(rows.map((row) => row.label)).toEqual([
      '해지 시도율',
      '해지 확정률',
      '계속 이용',
      '결제 확인됨',
      '결제 추정(응답 없음)',
    ]);
    expect(rows[0]).toMatchObject({ own: '50%', average: '25%', delta: '+25%p' });
    expect(rows[1]).toMatchObject({ own: '25%', average: '—', delta: '—' });
  });

  it('분야 평균이 없으면 평균·차이 칸은 비어 있다', () => {
    const [first] = metricRows(report());

    expect(first).toMatchObject({ average: '—', delta: '—' });
  });

  it('사유 분포는 5종을 같은 순서로, 막대 길이와 분야 평균을 함께 준다', () => {
    const rows = exitReasonRows(
      report({
        categoryAverage: { ...metrics({}, [1, 1, 1, 1, 0]), itemCount: 2 },
      }),
    );

    expect(rows.map((row) => row.label)).toEqual([
      '가격 부담',
      '기능·성능 부족',
      '사용성·UI 복잡',
      '단기 목적 달성',
      '대체 서비스 이동',
    ]);
    expect(rows[0]).toMatchObject({ count: 2, share: '67%', bar: 2 / 3 * 100, averageShare: '25%' });
    expect(rows[1]).toMatchObject({ count: 0, share: '0%', bar: 0 });
    expect(rows[4]).toMatchObject({ averageShare: '0%', averageBar: 0 });
  });

  it('응답이 없으면 사유 비율은 —, 막대는 0이다', () => {
    const rows = exitReasonRows(report({ metrics: metrics() }));

    expect(rows.every((row) => row.share === '—' && row.bar === 0)).toBe(true);
    expect(rows.every((row) => row.averageShare === '—' && row.averageBar === 0)).toBe(true);
  });
});
