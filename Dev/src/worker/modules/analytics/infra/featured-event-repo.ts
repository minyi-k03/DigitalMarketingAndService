import type { UtcInstant } from '../../../../shared/kst-date';
import type { FeaturedEventType, FeaturedPlacement } from '../domain/featured-event';

export interface FeaturedEventRow {
  id: string;
  catalogItemId: string;
  placement: FeaturedPlacement;
  type: FeaturedEventType;
  userId: string;
  occurredAt: UtcInstant;
}

/**
 * 이벤트를 넣고 실제로 넣었는지 돌려준다. 노출(IMPRESSION)은 같은 사용자·항목·위치에서
 * `[dayStart, dayEnd)`에 이미 있으면 넣지 않는다. 확인과 삽입을 한 문장으로 해 동시 요청에도 중복이 생기지 않는다.
 */
export async function insertFeaturedEvent(
  db: D1Database,
  event: FeaturedEventRow,
  day: { start: UtcInstant; end: UtcInstant },
): Promise<boolean> {
  const result = await db
    .prepare(
      `INSERT INTO featured_events (id, catalog_item_id, placement, type, user_id, occurred_at)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6
       WHERE ?4 <> 'IMPRESSION' OR NOT EXISTS (
         SELECT 1 FROM featured_events
         WHERE user_id = ?5 AND catalog_item_id = ?2 AND placement = ?3 AND type = 'IMPRESSION'
           AND occurred_at >= ?7 AND occurred_at < ?8
       )`,
    )
    .bind(
      event.id,
      event.catalogItemId,
      event.placement,
      event.type,
      event.userId,
      event.occurredAt,
      day.start,
      day.end,
    )
    .run();
  return result.meta.changes > 0;
}

/** `[start, end)`에 기록된 항목의 노출·클릭 건수 (이탈 분석 리포트). 사용자 정보는 읽지 않는다 */
export async function countFeaturedEvents(
  db: D1Database,
  catalogItemId: string,
  range: { start: UtcInstant; end: UtcInstant },
): Promise<{ impressions: number; clicks: number }> {
  const row = await db
    .prepare(
      `SELECT COALESCE(SUM(type = 'IMPRESSION'), 0) AS impressions,
              COALESCE(SUM(type = 'CLICK'), 0) AS clicks
         FROM featured_events
        WHERE catalog_item_id = ? AND occurred_at >= ? AND occurred_at < ?`,
    )
    .bind(catalogItemId, range.start, range.end)
    .first<{ impressions: number; clicks: number }>();
  return { impressions: row?.impressions ?? 0, clicks: row?.clicks ?? 0 };
}

/** 사용자의 항목별 마지막 노출 시각 (어느 위치든). 대안 매칭이 가장 오래전에 노출된 항목을 고를 때 쓴다 */
export async function lastImpressionAtByItem(
  db: D1Database,
  userId: string,
): Promise<Map<string, UtcInstant>> {
  const { results } = await db
    .prepare(
      `SELECT catalog_item_id, MAX(occurred_at) AS last_at
         FROM featured_events WHERE user_id = ? AND type = 'IMPRESSION'
        GROUP BY catalog_item_id`,
    )
    .bind(userId)
    .all<{ catalog_item_id: string; last_at: UtcInstant }>();
  return new Map(results.map((row) => [row.catalog_item_id, row.last_at]));
}

/**
 * `since` 이후(해당 시각 제외)에 사용자가 본 대안 매칭 배너 노출이 있는가.
 * `catalogItemId`를 주면 그 항목의 노출만 본다.
 */
export async function hasBannerImpressionAfter(
  db: D1Database,
  userId: string,
  since: UtcInstant,
  catalogItemId?: string,
): Promise<boolean> {
  const row = await db
    .prepare(
      `SELECT 1 AS found FROM featured_events
        WHERE user_id = ?1 AND placement = 'ALTERNATIVE_MATCH_BANNER' AND type = 'IMPRESSION'
          AND occurred_at > ?2 AND (?3 IS NULL OR catalog_item_id = ?3) LIMIT 1`,
    )
    .bind(userId, since, catalogItemId ?? null)
    .first();
  return row !== null;
}

/**
 * 배너 노출을 넣고 실제로 넣었는지 돌려준다. `since` 이후 사용자의 배너 노출이 이미 있으면 넣지 않는다.
 * 확인과 삽입을 한 문장으로 해 동시 요청에도 7일 1회가 지켜진다.
 */
export async function insertBannerImpressionOnce(
  db: D1Database,
  event: FeaturedEventRow,
  since: UtcInstant,
): Promise<boolean> {
  const result = await db
    .prepare(
      `INSERT INTO featured_events (id, catalog_item_id, placement, type, user_id, occurred_at)
       SELECT ?1, ?2, 'ALTERNATIVE_MATCH_BANNER', 'IMPRESSION', ?3, ?4
       WHERE NOT EXISTS (
         SELECT 1 FROM featured_events
          WHERE user_id = ?3 AND placement = 'ALTERNATIVE_MATCH_BANNER' AND type = 'IMPRESSION'
            AND occurred_at > ?5
       )`,
    )
    .bind(event.id, event.catalogItemId, event.userId, event.occurredAt, since)
    .run();
  return result.meta.changes > 0;
}
