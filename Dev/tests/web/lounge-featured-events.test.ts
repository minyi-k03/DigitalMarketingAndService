import { describe, expect, it } from 'vitest';
import { impressionKey, pendingImpressions } from '../../src/web/lounge/featured-events';

describe('BA 라운지 노출 이벤트 만들기 [S3][T60]', () => {
  it('슬롯과 라운지에 나온 항목마다 위치별 노출 이벤트를 만든다', () => {
    const events = pendingImpressions(
      [
        { placement: 'FEATURED_SLOT', ids: ['a'] },
        { placement: 'LOUNGE', ids: ['a', 'b'] },
      ],
      new Set(),
    );

    expect(events).toEqual([
      { catalogItemId: 'a', placement: 'FEATURED_SLOT', type: 'IMPRESSION' },
      { catalogItemId: 'a', placement: 'LOUNGE', type: 'IMPRESSION' },
      { catalogItemId: 'b', placement: 'LOUNGE', type: 'IMPRESSION' },
    ]);
  });

  it('이미 보낸 (위치, 항목)은 다시 만들지 않는다', () => {
    const sent = new Set([impressionKey({ catalogItemId: 'a', placement: 'LOUNGE' })]);

    const events = pendingImpressions([{ placement: 'LOUNGE', ids: ['a', 'b'] }], sent);

    expect(events.map((e) => e.catalogItemId)).toEqual(['b']);
  });

  it('같은 위치에 같은 항목이 겹쳐 있어도 한 번만 만든다', () => {
    const events = pendingImpressions([{ placement: 'LOUNGE', ids: ['a', 'a'] }], new Set());

    expect(events).toHaveLength(1);
  });
});
