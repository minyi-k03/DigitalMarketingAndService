import type { components } from '../../shared/api-types';

export type FeaturedPlacement = components['schemas']['FeaturedPlacement'];
export type FeaturedEventType = components['schemas']['FeaturedEventType'];

export interface FeaturedEventInput {
  catalogItemId: string;
  placement: FeaturedPlacement;
  type: FeaturedEventType;
}

export const impressionKey = ({
  catalogItemId,
  placement,
}: Pick<FeaturedEventInput, 'catalogItemId' | 'placement'>) => `${placement}:${catalogItemId}`;

/**
 * 화면에 새로 나타난 항목의 노출 이벤트를 만든다. 이미 보낸 것(`sent`)은 뺀다.
 * 서버도 하루 1회로 중복 제거하지만, 같은 화면에서 다시 그릴 때마다 요청하지 않도록 한 번 더 거른다.
 */
export function pendingImpressions(
  shown: { placement: FeaturedPlacement; ids: string[] }[],
  sent: ReadonlySet<string>,
): FeaturedEventInput[] {
  const events: FeaturedEventInput[] = [];
  const seen = new Set<string>();
  for (const { placement, ids } of shown) {
    for (const catalogItemId of ids) {
      const key = impressionKey({ placement, catalogItemId });
      if (sent.has(key) || seen.has(key)) continue;
      seen.add(key);
      events.push({ catalogItemId, placement, type: 'IMPRESSION' });
    }
  }
  return events;
}
