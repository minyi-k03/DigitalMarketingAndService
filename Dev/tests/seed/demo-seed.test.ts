/// <reference types="vite/client" />
import { env } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildDemoSeedSql, type SeedOptions } from '../../scripts/seed/build-seed.ts';
import { DEMO_GUARDED_SERVICES } from '../../scripts/seed/demo-data.ts';
import { GUARDED_SERVICES } from '../../scripts/seed/guarded-services.ts';
import type { GuardedServiceSeed } from '../../scripts/seed/seed-types.ts';
import { createAnalyticsService } from '../../src/worker/modules/analytics';
import { computeDarkPatternLevel } from '../../src/worker/modules/catalog/domain/dark-pattern';
import { validateCatalogItemInput } from '../../src/worker/modules/catalog/domain/validate-catalog-item';
import { catalogInput } from '../support/catalog-fixtures';
import { buildTrialTracking } from '../support/trial-tracking';
import { insertUser } from '../support/user-seed';

// 2026-12-03 12:00 KST. 직전 달(2026-11)과 이번 달(2026-12)이 리포트 코호트다
const NOW = '2026-12-03T03:00:00.000Z';
const DEFAULT_RUBRIC = { mediumMin: 2, highMin: 4 };

/** N5에서 직접 확인했다고 가정한 시험용 항목. 실제 서비스 값이 아니라 시드 동작만 확인한다 */
const TEST_GUARDED: GuardedServiceSeed = {
  ...catalogInput({
    name: '시험용 OTT',
    defaultTrialDays: 30,
    darkPatternScores: { menuDepth: 2, persuasionPopups: 2, forcedPcOrApp: 0 },
  }),
  seedKey: 'test-ott',
  lastVerifiedAt: '2026-11-28',
};

// 이 설정에서는 테스트끼리 D1이 격리되지 않으므로, 시드가 채우는 테이블을 외래키 순서대로 비운다
beforeEach(async () => {
  for (const table of [
    'featured_events',
    'exit_poll_responses',
    'notification_schedules',
    'trial_records',
    'catalog_change_logs',
    'catalog_items',
    'partners',
    'users',
  ]) {
    await env.DB.prepare(`DELETE FROM ${table}`).run();
  }
});

async function applySeed(options: Partial<SeedOptions> = {}) {
  const statements = buildDemoSeedSql({
    now: NOW,
    guardedServices: [],
    demoGuardedServices: [],
    ...options,
  });
  await env.DB.batch(statements.map((sql) => env.DB.prepare(sql)));
  return statements;
}

async function count(sql: string): Promise<number> {
  const row = await env.DB.prepare(sql).first<{ n: number }>();
  return row?.n ?? 0;
}

function setup() {
  const ctx = buildTrialTracking(NOW);
  const analytics = createAnalyticsService({
    db: env.DB,
    clock: ctx.clock,
    catalog: ctx.catalog,
    trialTracking: ctx.trialTracking,
  });
  return { ...ctx, analytics };
}

describe('T35 시연 시드: 적용과 멱등성', () => {
  it('빈 DB에 모든 문장이 제약(CHECK·FK·UNIQUE) 위반 없이 들어간다', async () => {
    await applySeed({ guardedServices: [TEST_GUARDED] });

    expect(await count('SELECT COUNT(*) AS n FROM partners')).toBe(3);
    expect(
      await count("SELECT COUNT(*) AS n FROM catalog_items WHERE kind = 'SPONSORED_TRIAL'"),
    ).toBe(4);
    expect(
      await count("SELECT COUNT(*) AS n FROM catalog_items WHERE kind = 'GUARDED_SERVICE'"),
    ).toBe(1);
    expect(await count('SELECT COUNT(*) AS n FROM trial_records')).toBeGreaterThan(0);
    expect(await count('SELECT COUNT(*) AS n FROM featured_events')).toBeGreaterThan(0);
  });

  it('두 번 넣어도 오류 없이 같은 결과다(고정 ID, ON CONFLICT DO NOTHING)', async () => {
    await applySeed({ guardedServices: [TEST_GUARDED] });
    const first = await count('SELECT COUNT(*) AS n FROM trial_records');
    await applySeed({ guardedServices: [TEST_GUARDED] });

    expect(await count('SELECT COUNT(*) AS n FROM trial_records')).toBe(first);
    expect(await count('SELECT COUNT(*) AS n FROM catalog_items')).toBe(5);
    expect(await count('SELECT COUNT(*) AS n FROM partners')).toBe(3);
  });

  it('문장 하나는 한 줄이다(D1 exec·wrangler --file이 줄 단위로 자른다)', () => {
    const statements = buildDemoSeedSql({ now: NOW, guardedServices: [TEST_GUARDED] });

    for (const sql of statements) expect(sql).not.toMatch(/[\r\n]/);
  });

  it('N5 확인 서비스도 가상 서비스도 없으면 GuardedService를 하나도 넣지 않는다', async () => {
    await applySeed();

    expect(
      await count("SELECT COUNT(*) AS n FROM catalog_items WHERE kind = 'GUARDED_SERVICE'"),
    ).toBe(0);
  });
});

describe('T35 시연 시드: 가상 파트너와 SponsoredTrial', () => {
  it('파트너·제휴 체험 이름에 시연용 데이터임을 표시한다(실존 회사 사칭 금지)', async () => {
    await applySeed();

    const { results: partners } = await env.DB.prepare(
      'SELECT company_name FROM partners',
    ).all<{ company_name: string }>();
    const { results: items } = await env.DB.prepare(
      "SELECT name FROM catalog_items WHERE kind = 'SPONSORED_TRIAL'",
    ).all<{ name: string }>();

    for (const row of [...partners.map((p) => p.company_name), ...items.map((i) => i.name)]) {
      expect(row).toContain('시연용');
    }
  });

  it('V-02 라운지는 최근 게시 순, 피처드 슬롯은 featured_order 순으로 최대 3개다', async () => {
    const { catalog } = setup();
    await applySeed();

    const lounge = await catalog.listLounge();
    const slots = await catalog.listFeaturedSlots();

    expect(lounge).toHaveLength(4);
    expect(lounge.every((item) => item.publicationStatus === 'PUBLISHED')).toBe(true);
    expect(slots).toHaveLength(3);
    // 슬롯 1·2·3번은 라운지에서도 최근 게시 순으로 앞쪽에 있다
    expect(slots.map((item) => item.id)).toEqual(lounge.slice(0, 3).map((item) => item.id));
  });

  it('제휴 체험은 가입 URL과 소유 파트너를 갖고, 분야가 겹치지 않는 3가지 이상이다', async () => {
    await applySeed();

    const { results } = await env.DB.prepare(
      "SELECT signup_url, owner_partner_id, service_category FROM catalog_items WHERE kind = 'SPONSORED_TRIAL'",
    ).all<{ signup_url: string | null; owner_partner_id: string | null; service_category: string }>();

    for (const row of results) {
      expect(row.signup_url).toMatch(/^https:\/\//);
      expect(row.owner_partner_id).not.toBeNull();
    }
    expect(new Set(results.map((row) => row.service_category)).size).toBeGreaterThanOrEqual(3);
  });

  it('시드한 SponsoredTrial은 카탈로그 검증 규칙(SPEC §2)을 모두 통과하는 값이다', async () => {
    const { catalog } = setup();
    await applySeed();

    for (const item of await catalog.listAdminCatalogItems()) {
      expect(
        validateCatalogItemInput(item, { allowedDeepLinkSchemes: [] }),
        `${item.name}: ${JSON.stringify(validateCatalogItemInput(item, { allowedDeepLinkSchemes: [] }))}`,
      ).toEqual([]);
    }
  });
});

describe('T35 시연 시드: GuardedService (N5 확인값만)', () => {
  it('데이터 파일의 모든 항목은 카탈로그 검증을 통과하고 확인일이 있다', () => {
    for (const service of GUARDED_SERVICES) {
      const { seedKey, ...input } = service;
      expect(seedKey).toMatch(/^[a-z0-9-]+$/);
      expect(
        validateCatalogItemInput({ ...input, kind: 'GUARDED_SERVICE' }, { allowedDeepLinkSchemes: [] }),
        service.name,
      ).toEqual([]);
    }
  });

  it('넣은 항목은 PUBLISHED이고 다크패턴 등급을 등급표대로 계산해 저장한다', async () => {
    const { catalog } = setup();
    await applySeed({ guardedServices: [TEST_GUARDED] });

    const [view] = (await catalog.listCatalog()).filter((item) => item.name === '시험용 OTT');

    expect(view).toMatchObject({ kind: 'GUARDED_SERVICE', publicationStatus: 'PUBLISHED' });
    expect(view?.darkPatternLevel).toBe(
      computeDarkPatternLevel(TEST_GUARDED.darkPatternScores, DEFAULT_RUBRIC),
    );
    expect(view?.lastVerifiedAt).toBe('2026-11-28');
  });

  it('S-01 새 사용자가 시드된 항목으로 체험 기록을 바로 만들 수 있다', async () => {
    const { catalog, trialTracking } = setup();
    await applySeed({ guardedServices: [TEST_GUARDED] });
    const item = (await catalog.listCatalog()).find((entry) => entry.name === '시험용 OTT');
    const userId = await insertUser();

    const record = await trialTracking.createTrialRecord({ userId, catalogItemId: item!.id });

    expect(record.status).toBe('TRACKING');
  });
});

describe('T35 시연 시드: 리포트용 기록·ExitPoll·FeaturedEvent', () => {
  it('시연 사용자는 알림을 받지 않고, 진행 중(TRACKING·CANCEL_ATTEMPTED) 기록·발송 대기 알림이 없다', async () => {
    await applySeed({ guardedServices: [TEST_GUARDED] });

    expect(
      await count("SELECT COUNT(*) AS n FROM users WHERE id LIKE 'seed-%' AND notification_enabled = 1"),
    ).toBe(0);
    expect(
      await count(
        "SELECT COUNT(*) AS n FROM trial_records WHERE status IN ('TRACKING', 'CANCEL_ATTEMPTED')",
      ),
    ).toBe(0);
    expect(
      await count("SELECT COUNT(*) AS n FROM notification_schedules WHERE status IN ('PENDING', 'SENDING')"),
    ).toBe(0);
  });

  it('MISSED_BILLED 기록마다 건너뛴(SKIPPED) 결제 확인 알림이 있어 00:10 배치가 건드리지 않는다 [S-03]', async () => {
    const { trialTracking } = setup();
    await applySeed({ guardedServices: [TEST_GUARDED] });
    const snapshot = () => env.DB.prepare('SELECT * FROM notification_schedules ORDER BY id').all();
    const before = await snapshot();

    expect(
      await count(
        `SELECT COUNT(*) AS n FROM trial_records r
          WHERE r.status = 'MISSED_BILLED'
            AND (SELECT COUNT(*) FROM notification_schedules n
                  WHERE n.trial_record_id = r.id AND n.slot = 'BILLING_CHECK' AND n.status = 'SKIPPED') <> 1`,
      ),
    ).toBe(0);
    const result = await trialTracking.runMissedBilledBatch();

    expect(result).toEqual({ transitioned: 0, scheduled: 0 });
    expect((await snapshot()).results).toEqual(before.results);
    expect(
      await count("SELECT COUNT(*) AS n FROM trial_records WHERE status = 'MISSED_BILLED'"),
    ).toBeGreaterThan(0);
  });

  it('ExitPoll 불변식: 해지 시도한 기록마다 응답이 정확히 1건이고 사본 사유와 같다', async () => {
    await applySeed({ guardedServices: [TEST_GUARDED] });

    expect(
      await count(
        `SELECT COUNT(*) AS n FROM trial_records t
          WHERE t.exit_reason IS NOT NULL
            AND (SELECT COUNT(*) FROM exit_poll_responses e
                  WHERE e.trial_record_id = t.id AND e.reason = t.exit_reason) <> 1`,
      ),
    ).toBe(0);
    expect(
      await count(
        'SELECT COUNT(*) AS n FROM exit_poll_responses e JOIN trial_records t ON t.id = e.trial_record_id WHERE t.exit_reason IS NULL',
      ),
    ).toBe(0);
  });

  it('T63 항목·월을 고르면 이탈 분석 리포트에 5가지 사유와 해지율이 나온다', async () => {
    const { analytics, catalog } = setup();
    await applySeed({ guardedServices: [TEST_GUARDED] });
    const guarded = (await catalog.listCatalog()).find((item) => item.name === '시험용 OTT')!;

    for (const month of ['2026-11', '2026-12']) {
      const report = await analytics.getChurnSummary(guarded.id, month);

      expect(report.metrics.total).toBeGreaterThan(0);
      expect(report.metrics.cancelConfirmedRate).toBeGreaterThan(0);
      expect(report.metrics.keptRate).toBeGreaterThan(0);
      expect(report.metrics.exitReasons.filter((entry) => entry.count > 0).length).toBeGreaterThanOrEqual(3);
      // 개인 식별 정보는 응답에 없다
      expect(JSON.stringify(report)).not.toMatch(/seed-user|userId/);
    }
  });

  it('T63 같은 분야 평균 시연을 위해 같은 분야의 항목이 둘 이상 있고 노출·클릭이 있다', async () => {
    const { analytics, catalog } = setup();
    await applySeed({ guardedServices: [TEST_GUARDED] });
    const items = await catalog.listCatalog();
    const guarded = items.find((item) => item.name === '시험용 OTT')!;
    const sponsoredOtt = (await catalog.listLounge()).find((item) => item.serviceCategory === 'OTT')!;

    const guardedReport = await analytics.getChurnSummary(guarded.id, '2026-11');
    const sponsoredReport = await analytics.getChurnSummary(sponsoredOtt.id, '2026-11');

    expect(guardedReport.categoryAverage).not.toBeNull();
    expect(sponsoredReport.categoryAverage).not.toBeNull();
    expect(sponsoredReport.featured.impressions).toBeGreaterThan(0);
    expect(sponsoredReport.featured.clicks).toBeGreaterThan(0);
    expect(sponsoredReport.featured.clicks).toBeLessThan(sponsoredReport.featured.impressions);
  });

  it('FeaturedEvent는 사용자·항목·위치·날짜당 노출 1건이다(하루 1회 중복 제거와 같은 기준)', async () => {
    await applySeed({ guardedServices: [TEST_GUARDED] });

    expect(
      await count(
        `SELECT COUNT(*) AS n FROM (
           SELECT 1 FROM featured_events WHERE type = 'IMPRESSION'
            GROUP BY user_id, catalog_item_id, placement, substr(occurred_at, 1, 10)
           HAVING COUNT(*) > 1)`,
      ),
    ).toBe(0);
  });

  it('MISSED_BILLED·BILLED_CONFIRMED는 결제일 다음 날 이후에만 있다(배치는 결제일 다음 날 00:10 KST, SPEC §5)', async () => {
    await applySeed({ guardedServices: [TEST_GUARDED] });

    expect(
      await count(
        `SELECT COUNT(*) AS n FROM trial_records
          WHERE status IN ('MISSED_BILLED', 'BILLED_CONFIRMED')
            AND (billing_date >= '2026-12-03' OR status_changed_at < billing_date || 'T15:10:00.000Z')`,
      ),
    ).toBe(0);
  });

  it('응답 없이 남은 MISSED_BILLED(미해지 결제 추정, SPEC §12)가 있고, 해지 시도 뒤 놓친 기록과 구분된다', async () => {
    await applySeed({ guardedServices: [TEST_GUARDED] });

    expect(
      await count(
        "SELECT COUNT(*) AS n FROM trial_records WHERE status = 'MISSED_BILLED' AND exit_reason IS NULL AND cancel_attempted_at IS NULL",
      ),
    ).toBeGreaterThan(0);
    expect(
      await count(
        "SELECT COUNT(*) AS n FROM trial_records WHERE status = 'MISSED_BILLED' AND exit_reason IS NOT NULL",
      ),
    ).toBeGreaterThan(0);
  });

  it('GuardedService의 확인일이 형식에 맞지 않거나 미래면 시드를 거부한다(N5 확인값만)', () => {
    for (const lastVerifiedAt of ['2026/11/28', '2026-12-04', '']) {
      expect(() =>
        buildDemoSeedSql({ now: NOW, guardedServices: [{ ...TEST_GUARDED, lastVerifiedAt }] }),
      ).toThrow(/lastVerifiedAt/);
    }
  });

  it.each([
    ['KST 12-03 12:00', '2026-12-03T03:00:00.000Z'],
    ['KST 12-03 00:05(배치 전)', '2026-12-02T15:05:00.000Z'],
    ['KST 12-03 00:10(배치 시각)', '2026-12-02T15:10:00.000Z'],
    ['KST 12-01 00:30(매달 1일)', '2026-11-30T15:30:00.000Z'],
    ['KST 12-02 00:05(1일 배치 전)', '2026-12-01T15:05:00.000Z'],
    ['KST 2027-01-01 12:00(연초)', '2027-01-01T03:00:00.000Z'],
  ])('시각 불변식 - %s: 미래 시각이 없고 결제 이후 상태는 결제일 다음 날 00:10 KST 이후다', async (_label, now) => {
    await applySeed({ now, guardedServices: [TEST_GUARDED] });

    expect(await count('SELECT COUNT(*) AS n FROM trial_records')).toBeGreaterThan(0);
    for (const column of ['created_at', 'status_changed_at', 'cancel_attempted_at', 'confirmed_at']) {
      expect(
        await count(`SELECT COUNT(*) AS n FROM trial_records WHERE ${column} > '${now}'`),
        column,
      ).toBe(0);
    }
    expect(
      await count(`SELECT COUNT(*) AS n FROM featured_events WHERE occurred_at > '${now}'`),
    ).toBe(0);
    expect(
      await count(
        `SELECT COUNT(*) AS n FROM trial_records
          WHERE status IN ('MISSED_BILLED', 'BILLED_CONFIRMED')
            AND status_changed_at < billing_date || 'T15:10:00.000Z'`,
      ),
    ).toBe(0);
  });

  it('ALTERNATIVE_MATCH_BANNER 노출은 한 사용자에게 7일 안에 1건을 넘지 않는다(7일 1회, SPEC §11)', async () => {
    await applySeed({ guardedServices: [TEST_GUARDED] });

    expect(
      await count(
        `SELECT COUNT(*) AS n FROM featured_events a
           JOIN featured_events b ON a.user_id = b.user_id AND a.id < b.id
          WHERE a.placement = 'ALTERNATIVE_MATCH_BANNER' AND a.type = 'IMPRESSION'
            AND b.placement = 'ALTERNATIVE_MATCH_BANNER' AND b.type = 'IMPRESSION'
            AND abs(julianday(a.occurred_at) - julianday(b.occurred_at)) < 7`,
      ),
    ).toBe(0);
    expect(
      await count(
        "SELECT COUNT(*) AS n FROM featured_events WHERE placement = 'ALTERNATIVE_MATCH_BANNER' AND type = 'IMPRESSION'",
      ),
    ).toBeGreaterThan(0);
  });

  it('이번 달 기록의 날짜는 오늘(2026-12-03)을 넘지 않는다', async () => {
    await applySeed({ guardedServices: [TEST_GUARDED] });

    expect(
      await count("SELECT COUNT(*) AS n FROM trial_records WHERE billing_date > '2026-12-03'"),
    ).toBe(0);
    expect(
      await count("SELECT COUNT(*) AS n FROM featured_events WHERE occurred_at > '2026-12-03T03:00:00.000Z'"),
    ).toBe(0);
  });
});

describe('T35 시연 시드: 기존 DB 보존과 입력 거부', () => {
  it('운영자가 이미 지정한 피처드 슬롯과 충돌하면 조용히 건너뛰지 않고 명확한 오류로 중단한다', async () => {
    await env.DB.prepare(
      `INSERT INTO catalog_items (
         id, kind, name, publication_status, service_category, monthly_price, default_trial_days,
         is_global_time_zone_buffer_required, dark_pattern_scores, dark_pattern_level, escape_pattern,
         escape_guide_steps, escape_link, access_retention_policy, support_contact, last_verified_at,
         featured_order, created_at, updated_at
       ) VALUES ('real-item', 'GUARDED_SERVICE', '실제 항목', 'PUBLISHED', 'OTT', 1000, 7, 0,
         '{"menuDepth":0,"persuasionPopups":0,"forcedPcOrApp":0}', 'LOW', 'DIRECT_LINK', '["a"]',
         'https://example.com/c', 'RETAIN_UNTIL_END', '{"email":"a@example.com"}', '2026-11-01', 1,
         '2026-11-01T00:00:00.000Z', '2026-11-01T00:00:00.000Z')`,
    ).run();

    await expect(applySeed()).rejects.toThrow(/featured_order/);

    // 시드는 전부 되돌려지고(batch 원자성) 기존 행은 그대로다
    expect(await count("SELECT COUNT(*) AS n FROM catalog_items WHERE id LIKE 'seed-%'")).toBe(0);
    expect(await count("SELECT COUNT(*) AS n FROM catalog_items WHERE id = 'real-item'")).toBe(1);
  });

  it('시드 접두사가 없는 기존 행은 읽지도 바꾸지도 않고, 재실행해도 시드 행 수가 같다', async () => {
    await insertUser('real-user');
    await applySeed({ guardedServices: [TEST_GUARDED] });
    const first = await count("SELECT COUNT(*) AS n FROM trial_records WHERE id LIKE 'seed-%'");
    await applySeed({ guardedServices: [TEST_GUARDED] });

    expect(await count("SELECT COUNT(*) AS n FROM users WHERE id = 'real-user'")).toBe(1);
    expect(await count("SELECT COUNT(*) AS n FROM trial_records WHERE id LIKE 'seed-%'")).toBe(first);
    expect(await count("SELECT COUNT(*) AS n FROM trial_records WHERE id NOT LIKE 'seed-%'")).toBe(0);
  });

  const seedWith = (override: Record<string, unknown>) =>
    buildDemoSeedSql({
      now: NOW,
      guardedServices: [{ ...TEST_GUARDED, ...override } as GuardedServiceSeed],
    });

  it.each([
    ['존재하지 않는 달력 날짜', { lastVerifiedAt: '2026-02-31' }, /lastVerifiedAt/],
    ['http 해지 링크', { escapeLink: 'http://example.com/cancel' }, /escapeLink/],
    ['4단계 해지 가이드', { escapeGuideSteps: ['1', '2', '3', '4'] }, /escapeGuideSteps/],
    ['빈 해지 단계', { escapeGuideSteps: ['1', ' '] }, /escapeGuideSteps/],
    ['연락처 없음', { supportContact: {} }, /supportContact/],
    ['PC_OR_APP_FORCED인데 채널 없음', { escapePattern: 'PC_OR_APP_FORCED' }, /forcedChannel/],
    [
      'APP 채널인데 대체 URL 없음',
      { escapePattern: 'PC_OR_APP_FORCED', forcedChannel: 'APP' },
      /escapeLinkFallbackUrl/,
    ],
    ['http 가입 URL', { signupUrl: 'http://example.com/signup' }, /signupUrl/],
    [
      '허용되지 않는 다크패턴 점수',
      { darkPatternScores: { menuDepth: 3, persuasionPopups: 0, forcedPcOrApp: 0 } },
      /darkPatternScores/,
    ],
    ['소수 월 요금', { monthlyPrice: 9900.5 }, /monthlyPrice/],
    ['범위 밖 체험 일수', { defaultTrialDays: 400 }, /defaultTrialDays/],
  ])('GuardedService 입력 거부 - %s(SPEC §2)', (_label, override, pattern) => {
    expect(() => seedWith(override)).toThrow(pattern);
  });
});

describe('T35 시연 시드: 가상 GuardedService 8개(발표용 목업, N5 대체)', () => {
  const seedDemo = (extra: Partial<SeedOptions> = {}) =>
    applySeed({ demoGuardedServices: DEMO_GUARDED_SERVICES, ...extra });

  it('가상 서비스는 정확히 8개이고, 옵션을 생략한 기본 실행에도 포함된다', () => {
    expect(DEMO_GUARDED_SERVICES).toHaveLength(8);

    const byDefault = buildDemoSeedSql({ now: NOW, guardedServices: [] });
    const explicit = buildDemoSeedSql({
      now: NOW,
      guardedServices: [],
      demoGuardedServices: DEMO_GUARDED_SERVICES,
    });

    expect(byDefault).toEqual(explicit);
  });

  it('모두 PUBLISHED GuardedService이고 이름에 시연용을 표시하며, 링크는 example.com뿐이다(실서비스 사칭 금지)', async () => {
    const { catalog } = setup();
    await seedDemo();

    const guarded = (await catalog.listAdminCatalogItems()).filter(
      (item) => item.kind === 'GUARDED_SERVICE',
    );

    expect(guarded).toHaveLength(8);
    for (const item of guarded) {
      expect(item.publicationStatus).toBe('PUBLISHED');
      expect(item.name).toContain('시연용');
      const urls = [
        item.escapeLink,
        item.escapeLinkFallbackUrl,
        item.supportContact.url,
        item.eduBenefit?.url,
      ].filter((url): url is string => url !== undefined);
      for (const url of urls) expect(new URL(url).hostname).toBe('example.com');
    }
  });

  it('카탈로그 검증 규칙(SPEC §2)을 모두 통과하고 시드 시 검증기로도 거른다', async () => {
    const { catalog } = setup();
    await seedDemo();

    for (const item of (await catalog.listAdminCatalogItems()).filter(
      (entry) => entry.kind === 'GUARDED_SERVICE',
    )) {
      expect(validateCatalogItemInput(item, { allowedDeepLinkSchemes: [] }), item.name).toEqual([]);
    }
    expect(() =>
      buildDemoSeedSql({
        now: NOW,
        guardedServices: [],
        demoGuardedServices: [{ ...DEMO_GUARDED_SERVICES[0]!, escapeLink: 'http://example.com/x' }],
      }),
    ).toThrow(/escapeLink/);
  });

  it('해지 방식 3종·다크패턴 등급 3종·강제 채널 2종·5개 이상 분야가 섞여 있다', async () => {
    const { catalog } = setup();
    await seedDemo();

    const guarded = (await catalog.listAdminCatalogItems()).filter(
      (item) => item.kind === 'GUARDED_SERVICE',
    );

    expect(new Set(guarded.map((item) => item.escapePattern))).toEqual(
      new Set(['DIRECT_LINK', 'SPA_MODAL_GUIDE', 'PC_OR_APP_FORCED']),
    );
    expect(new Set(guarded.map((item) => item.darkPatternLevel))).toEqual(
      new Set(['HIGH', 'MEDIUM', 'LOW']),
    );
    expect(new Set(guarded.map((item) => item.forcedChannel).filter(Boolean))).toEqual(
      new Set(['APP', 'PC_WEB']),
    );
    expect(new Set(guarded.map((item) => item.serviceCategory)).size).toBeGreaterThanOrEqual(5);
    // 해지 즉시 중단 서비스는 백업 체크리스트를 보여 줄 수 있어야 한다(SPEC §2)
    expect(
      guarded.some(
        (item) =>
          item.accessRetentionPolicy === 'IMMEDIATE_TERMINATION' &&
          (item.backupChecklist?.length ?? 0) > 0,
      ),
    ).toBe(true);
  });

  it('S-01·S-02 새 사용자가 8개 모두로 체험 기록을 만들고 해지 시도를 시작할 수 있다', async () => {
    const { catalog, trialTracking } = setup();
    await seedDemo();
    const userId = await insertUser();

    for (const item of (await catalog.listCatalog()).filter(
      (entry) => entry.kind === 'GUARDED_SERVICE',
    )) {
      const record = await trialTracking.createTrialRecord({ userId, catalogItemId: item.id });
      expect(record.status, item.name).toBe('TRACKING');
      await trialTracking.startCancelAttempt({
        userId,
        trialRecordId: record.id,
        exitReason: 'PRICE_BURDEN',
      });
    }
  });

  it('대안 매칭: 가상 OTT를 해지하면 같은 분야의 제휴 체험 배너가 뜬다(S-04, T62)', async () => {
    const { analytics, catalog, trialTracking } = setup();
    await seedDemo();
    const from = (await catalog.listCatalog()).find((item) => item.name.includes('영상플러스'))!;
    const userId = await insertUser();
    const record = await trialTracking.createTrialRecord({ userId, catalogItemId: from.id });
    const ref = { userId, trialRecordId: record.id };
    await trialTracking.startCancelAttempt({ ...ref, exitReason: 'PRICE_BURDEN' });
    await trialTracking.confirmCancel(ref);

    const picked = await analytics.pickAlternativeMatch(ref);

    expect(picked).toMatchObject({ kind: 'SPONSORED_TRIAL', serviceCategory: 'OTT' });
    expect(picked?.name).toContain('시연용');
  });

  it('T63 가상 서비스의 이탈 분석 리포트에 분야 평균이 나온다', async () => {
    const { analytics, catalog } = setup();
    await seedDemo();
    const items = await catalog.listCatalog();
    const ott = items.find((item) => item.name.includes('영상플러스'))!;

    const report = await analytics.getChurnSummary(ott.id, '2026-11');

    expect(report.metrics.total).toBeGreaterThan(0);
    expect(report.categoryAverage).not.toBeNull();
  });

  it('N5 확인 서비스와 가상 서비스를 함께 넣을 수 있고, seedKey가 겹치면 거부한다', async () => {
    const { catalog } = setup();
    await seedDemo({ guardedServices: [TEST_GUARDED] });

    expect(
      (await catalog.listCatalog()).filter((item) => item.kind === 'GUARDED_SERVICE'),
    ).toHaveLength(9);
    expect(() =>
      buildDemoSeedSql({
        now: NOW,
        guardedServices: [{ ...TEST_GUARDED, seedKey: DEMO_GUARDED_SERVICES[0]!.seedKey }],
        demoGuardedServices: DEMO_GUARDED_SERVICES,
      }),
    ).toThrow(/seedKey/);
  });

  it('가상 서비스의 확인일은 시드한 날(오늘 KST)이다', async () => {
    await seedDemo();

    expect(
      await count(
        "SELECT COUNT(*) AS n FROM catalog_items WHERE kind = 'GUARDED_SERVICE' AND last_verified_at <> '2026-12-03'",
      ),
    ).toBe(0);
  });
});


// 서비스 로고는 R2 없이 정적 파일(`src/web/public/service-logos/`)로 둔다. 파일 시스템 대신 Vite로 내용을 읽는다
const LOGO_FILES = import.meta.glob('../../src/web/public/service-logos/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const logoFileOf = (logoUrl: string) => LOGO_FILES[`../../src/web/public${logoUrl}`];

describe('T35 시연 시드: 서비스 로고(정적 파일)', () => {
  const seedDemo = () => applySeed({ demoGuardedServices: DEMO_GUARDED_SERVICES });

  it('시드한 12개 항목 모두 /service-logos/{seedKey}.svg 로고를 갖고 파일이 실제로 있다', async () => {
    await seedDemo();

    const { results } = await env.DB.prepare(
      "SELECT id, logo_url FROM catalog_items WHERE id LIKE 'seed-item-%' ORDER BY id",
    ).all<{ id: string; logo_url: string | null }>();

    expect(results).toHaveLength(12);
    for (const row of results) {
      const seedKey = row.id.replace('seed-item-', '');
      expect(row.logo_url, row.id).toBe(`/service-logos/${seedKey}.svg`);
      expect(logoFileOf(row.logo_url ?? ''), row.id).toContain('<svg');
    }
  });

  it('로고 파일은 가벼운 SVG이고 스크립트·외부 주소·이미지 참조를 담지 않는다', () => {
    const files = Object.entries(LOGO_FILES);

    expect(files).toHaveLength(12);
    for (const [path, svg] of files) {
      expect(svg.length, path).toBeLessThan(4096);
      expect(svg, path).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
      expect(svg, path).not.toMatch(/<script|<image|<foreignObject|href=|javascript:|\bon[a-z]+=/i);
    }
  });

  it('로고 없이 이미 들어간 시드 행은 재시드로 채우고, 운영자가 바꾼 로고는 덮어쓰지 않는다', async () => {
    await seedDemo();
    await env.DB.prepare(
      "UPDATE catalog_items SET logo_url = NULL WHERE id = 'seed-item-demo-music'",
    ).run();
    await env.DB.prepare(
      "UPDATE catalog_items SET logo_url = '/logos/custom/own.png' WHERE id = 'seed-item-demo-ai'",
    ).run();

    await seedDemo();

    const logo = async (id: string) =>
      (
        await env.DB.prepare('SELECT logo_url FROM catalog_items WHERE id = ?')
          .bind(id)
          .first<{ logo_url: string | null }>()
      )?.logo_url;
    expect(await logo('seed-item-demo-music')).toBe('/service-logos/demo-music.svg');
    expect(await logo('seed-item-demo-ai')).toBe('/logos/custom/own.png');
  });
});
