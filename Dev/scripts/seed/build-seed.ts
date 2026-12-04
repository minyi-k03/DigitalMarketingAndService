// 시연 데이터 시드 SQL 생성기 (T35, implementation-plan §7.3).
//
// - `migrations/`가 아니라 이 스크립트로 넣는다. 고정 ID(`seed-…`)와 ON CONFLICT (키) DO NOTHING이라 몇 번을 실행해도 같은
//   결과이고, 시연 데이터가 아닌 행(`seed-` 접두사가 없는 행)은 읽지도 바꾸지도 않는다.
// - 문장 하나가 한 줄이다. D1 `exec`와 `wrangler d1 execute --file`이 줄 단위로 문장을 자르기 때문이다.
// - 날짜·시각 계산은 `Date.UTC` 기반 일 단위 연산만 쓴다(KST 고정 오프셋). 현재 시각은 호출자가 `now`로 넘긴다.
// - Node가 타입을 지우고 직접 실행하므로, 카탈로그 검증기·다크패턴 등급 계산은 타입 import만 있는 도메인 파일을 그대로 쓴다.
import { computeDarkPatternLevel } from '../../src/worker/modules/catalog/domain/dark-pattern.ts';
import { validateCatalogItemInput } from '../../src/worker/modules/catalog/domain/validate-catalog-item.ts';
import type { components } from '../../src/shared/api-types.ts';
import { DEMO_GUARDED_SERVICES, DEMO_PARTNERS, DEMO_SPONSORED_TRIALS } from './demo-data.ts';
import type { GuardedServiceSeed, SeedOptions } from './seed-types.ts';

export type { SeedOptions } from './seed-types.ts';

type Value = string | number | null;
type ExitReason = components['schemas']['ExitReason'];
type ServiceCategory = components['schemas']['ServiceCategory'];
type Outcome =
  | { status: 'CANCELED_CONFIRMED'; reason: ExitReason }
  | { status: 'MISSED_BILLED'; reason: ExitReason }
  | { status: 'KEPT' | 'BILLED_CONFIRMED' | 'MISSED_BILLED'; reason?: undefined };

/** 마이그레이션 0001의 `catalog.darkPatternRubric` 기본값(SPEC §2). 등급은 합산 점수로 정한다 */
const DARK_PATTERN_RUBRIC = { mediumMin: 2, highMin: 4 };
const DEMO_USER_COUNT = 10;
/** 항목 하나가 배너 노출을 주는 시연 사용자 수. 사용자당 7일 1회라 항목끼리 사용자가 겹치지 않게 나눈다(SPEC §11) */
const BANNER_USERS_PER_ITEM = 2;
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const KST_OFFSET_MS = 9 * HOUR_MS;
/** `MISSED_BILLED` 배치는 결제일 다음 날 00:10 KST에 돈다(SPEC §5·§17) */
const BATCH_MINUTE_OF_DAY = 10;

/**
 * 한 항목·한 달의 기록 11칸 순환표. 기록 수를 8~10개로 바꿔 항목마다 분포가 다르게 보이게 한다.
 * 사유가 있는 MISSED_BILLED는 해지를 시도했다가 결제일이 지난 기록이라 응답을 보존하고(SPEC §5),
 * 사유가 없는 MISSED_BILLED는 TRACKING에서 그대로 결제일이 지난 기록이다(SPEC §12 미해지 결제 추정).
 */
const OUTCOME_CYCLE: readonly Outcome[] = [
  { status: 'CANCELED_CONFIRMED', reason: 'PRICE_BURDEN' },
  { status: 'CANCELED_CONFIRMED', reason: 'PRICE_BURDEN' },
  { status: 'CANCELED_CONFIRMED', reason: 'COMPLEX_UX' },
  { status: 'CANCELED_CONFIRMED', reason: 'SHORT_TERM_GOAL_MET' },
  { status: 'CANCELED_CONFIRMED', reason: 'LACK_OF_FEATURES' },
  { status: 'CANCELED_CONFIRMED', reason: 'MOVED_TO_ALTERNATIVE' },
  { status: 'KEPT' },
  { status: 'KEPT' },
  { status: 'BILLED_CONFIRMED' },
  { status: 'MISSED_BILLED', reason: 'COMPLEX_UX' },
  { status: 'MISSED_BILLED' },
];

// ---------- SQL ----------

function literal(value: Value): string {
  if (value === null) return 'NULL';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`숫자가 아닌 값: ${value}`);
    return String(value);
  }
  if (/[\r\n\0]/.test(value)) throw new Error(`줄바꿈·NUL은 시드 값에 쓸 수 없습니다: ${value}`);
  return `'${value.replaceAll("'", "''")}'`;
}

/**
 * 같은 키의 행이 이미 있으면 건너뛴다(재실행 멱등성). 충돌 대상을 키로 한정해, 다른 고유 제약(예: 운영자가 이미 쓴
 * 피처드 슬롯 번호)과 부딪치면 조용히 넘어가지 않고 오류로 중단한다. `OR IGNORE`는 CHECK 위반까지 숨기므로 쓰지 않는다.
 */
function insert(table: string, row: Record<string, Value>, conflictKey = 'id'): string {
  const entries = Object.entries(row);
  const columns = entries.map(([column]) => column).join(', ');
  const values = entries.map(([, value]) => literal(value)).join(', ');
  return `INSERT INTO ${table} (${columns}) VALUES (${values}) ON CONFLICT (${conflictKey}) DO NOTHING`;
}

const json = (value: unknown): string => JSON.stringify(value);

// ---------- KST 날짜·시각 ----------

const pad = (n: number): string => String(n).padStart(2, '0');

function parts(date: string): [number, number, number] {
  const [y = 0, m = 0, d = 0] = date.split('-').map(Number);
  return [y, m, d];
}

function addDays(date: string, days: number): string {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** 실제로 있는 달력 날짜(`YYYY-MM-DD`)인지 */
function isCalendarDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && addDays(value, 0) === value;
}

/** KST 날짜의 `hour:minute`에 해당하는 UTC 시각 */
function kstInstant(date: string, hour: number, minute: number): string {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d, hour - 9, minute)).toISOString();
}

function previousMonth(month: string): string {
  const [y, m] = parts(`${month}-01`);
  return m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`;
}

/** 두 날짜 중 늦은 쪽 */
const laterOf = (a: string, b: string): string => (a > b ? a : b);

/** 시드 기준 시각에서 파생되는 날짜·시각. 미래 시각의 기록이 생기지 않도록 모든 시각이 이를 따른다 */
interface Timeline {
  now: string;
  nowMs: number;
  /** 오늘(KST) */
  today: string;
  todayDay: number;
  currentMonth: string;
  /** 리포트 코호트: 직전 달, 이번 달 */
  months: [string, string];
  /** 이번 달에서 결제 이후 상태(MISSED_BILLED·BILLED_CONFIRMED)가 될 수 있는 마지막 결제일. 1보다 작으면 없다 */
  lastBilledDay: number;
  capped: (instant: string) => string;
  /** 그 달의 `day`일. 이번 달은 `lastDay`(포함)를 넘기지 않는다 */
  dayOf: (month: string, day: number, lastDay: number) => string;
}

function createTimeline(nowIso: string): Timeline {
  const nowMs = Date.parse(nowIso);
  if (Number.isNaN(nowMs)) throw new Error(`잘못된 시각: ${nowIso}`);
  const now = new Date(nowMs).toISOString();
  const kstMs = nowMs + KST_OFFSET_MS;
  const today = new Date(kstMs).toISOString().slice(0, 10);
  const todayDay = parts(today)[2];
  const currentMonth = today.slice(0, 7);
  const minuteOfDay = (kstMs % DAY_MS) / 60_000;
  // 결제일 다음 날 00:10 KST 배치가 아직 안 돌았으면 어제 결제일의 기록도 MISSED_BILLED일 수 없다
  const batchDoneToday = minuteOfDay >= BATCH_MINUTE_OF_DAY;
  return {
    now,
    nowMs,
    today,
    todayDay,
    currentMonth,
    months: [previousMonth(currentMonth), currentMonth],
    lastBilledDay: todayDay - (batchDoneToday ? 1 : 2),
    capped: (instant) => (instant > now ? now : instant),
    dayOf: (month, day, lastDay) =>
      `${month}-${pad(month === currentMonth ? Math.min(day, lastDay) : day)}`,
  };
}

// ---------- 입력 검증 ----------

const itemId = (seedKey: string): string => `seed-item-${seedKey}`;
const userId = (index: number): string => `seed-user-${pad(index + 1)}`;

/**
 * N5 확인값이 어긋난 채 들어가지 않게 막는다. 카탈로그 등록과 같은 검증기(SPEC §2)를 쓰고,
 * 검증기가 보지 않는 값(달력 날짜, 다크패턴 점수 허용값, 정수 범위)은 여기서 더 본다.
 */
function assertGuardedServices(services: readonly GuardedServiceSeed[], today: string): void {
  const seen = new Set<string>();
  for (const { seedKey, ...service } of services) {
    const problems: string[] = [];
    if (!/^[a-z0-9-]+$/.test(seedKey)) problems.push('seedKey는 영문 소문자·숫자·하이픈이어야 합니다');
    if (seen.has(seedKey)) problems.push('seedKey가 겹칩니다');
    seen.add(seedKey);
    if (!isCalendarDate(service.lastVerifiedAt) || service.lastVerifiedAt > today) {
      problems.push(`lastVerifiedAt은 오늘(${today}) 이전의 실제 날짜(YYYY-MM-DD)여야 합니다`);
    }
    if (!Number.isInteger(service.monthlyPrice) || service.monthlyPrice < 0) {
      problems.push('monthlyPrice는 0 이상의 정수(원)여야 합니다');
    }
    if (
      !Number.isInteger(service.defaultTrialDays) ||
      service.defaultTrialDays < 1 ||
      service.defaultTrialDays > 365
    ) {
      problems.push('defaultTrialDays는 1~365의 정수여야 합니다');
    }
    const { menuDepth, persuasionPopups, forcedPcOrApp } = service.darkPatternScores;
    if (![0, 1, 2].includes(menuDepth)) problems.push('darkPatternScores.menuDepth는 0·1·2');
    if (![0, 1, 2].includes(persuasionPopups)) problems.push('darkPatternScores.persuasionPopups는 0·1·2');
    if (![0, 2].includes(forcedPcOrApp)) problems.push('darkPatternScores.forcedPcOrApp은 0·2');
    for (const { field, message } of validateCatalogItemInput(
      { ...service, kind: 'GUARDED_SERVICE' },
      { allowedDeepLinkSchemes: [] },
    )) {
      problems.push(`${field}: ${message}`);
    }
    if (problems.length > 0) {
      throw new Error(
        `GuardedService '${service.name}'(${seedKey})을 시드할 수 없습니다: ${problems.join('; ')}`,
      );
    }
  }
}

// ---------- 테이블별 생성 ----------

interface SeedItem {
  seedKey: string;
  id: string;
  serviceCategory: ServiceCategory;
  monthlyPrice: number;
  defaultTrialDays: number;
  bufferApplied: boolean;
  /** 피처드 슬롯에 오른 항목 */
  featured: boolean;
  /** 제휴 체험이면 그중 몇 번째인지(배너 사용자 배정에 쓴다). 방어 대상 서비스는 `null` */
  sponsoredIndex: number | null;
}

/** 두 종류의 항목이 함께 쓰는 입력 필드(`CatalogItemInput`에서 종류별로 다른 것만 뺀 부분) */
type CatalogFields = Omit<GuardedServiceSeed, 'seedKey' | 'lastVerifiedAt' | 'logoUrl'>;

interface CatalogRowExtras {
  id: string;
  kind: 'GUARDED_SERVICE' | 'SPONSORED_TRIAL';
  logoUrl: string | null;
  signupUrl: string | null;
  ownerPartnerId: string | null;
  lastVerifiedAt: string;
  publishedAt: string;
  featuredOrder: number | null;
  now: string;
}

/** 시드하는 항목은 모두 PUBLISHED다. GuardedService·SponsoredTrial이 같은 컬럼을 채운다 */
function catalogItemStatement(item: CatalogFields, extras: CatalogRowExtras): string {
  return insert('catalog_items', {
    id: extras.id,
    kind: extras.kind,
    name: item.name,
    logo_url: extras.logoUrl,
    signup_url: extras.signupUrl,
    publication_status: 'PUBLISHED',
    owner_partner_id: extras.ownerPartnerId,
    service_category: item.serviceCategory,
    monthly_price: item.monthlyPrice,
    default_trial_days: item.defaultTrialDays,
    is_global_time_zone_buffer_required: item.isGlobalTimeZoneBufferRequired ? 1 : 0,
    dark_pattern_scores: json(item.darkPatternScores),
    dark_pattern_level: computeDarkPatternLevel(item.darkPatternScores, DARK_PATTERN_RUBRIC),
    escape_pattern: item.escapePattern,
    forced_channel: item.forcedChannel ?? null,
    escape_guide_steps: json(item.escapeGuideSteps),
    escape_link: item.escapeLink,
    escape_link_fallback_url: item.escapeLinkFallbackUrl ?? null,
    access_retention_policy: item.accessRetentionPolicy,
    backup_checklist: item.backupChecklist ? json(item.backupChecklist) : null,
    edu_benefit: item.eduBenefit ? json(item.eduBenefit) : null,
    support_contact: json(item.supportContact),
    last_verified_at: extras.lastVerifiedAt,
    published_at: extras.publishedAt,
    featured_order: extras.featuredOrder,
    created_at: extras.now,
    updated_at: extras.now,
  });
}

/**
 * 이미 들어간 시드 행은 INSERT가 건드리지 않으므로, 로고가 비어 있는 행만 채운다(운영자가 바꾼 로고는 덮어쓰지 않는다).
 * 로고 기능(T11) 이전에 시드한 DB에서 다시 실행해도 로고가 붙는다.
 */
function fillLogoStatements(id: string, logoUrl: string | null): string[] {
  if (logoUrl === null) return [];
  return [
    `UPDATE catalog_items SET logo_url = ${literal(logoUrl)} WHERE id = ${literal(id)} AND logo_url IS NULL`,
  ];
}

function partnerAndUserStatements(now: string): string[] {
  const partners = DEMO_PARTNERS.map((partner) =>
    insert('partners', {
      id: partner.id,
      company_name: partner.companyName,
      contact_email: partner.contactEmail,
      created_at: now,
    }),
  );
  const users = Array.from({ length: DEMO_USER_COUNT }, (_, index) =>
    insert('users', {
      id: userId(index),
      kakao_id: `seed-demo-${pad(index + 1)}`,
      nickname: `시연용 사용자 ${pad(index + 1)}`,
      notification_enabled: 0,
      role: 'USER',
      created_at: now,
    }),
  );
  return [...partners, ...users];
}

/** 항목 목록과 `catalog_items` INSERT. 방어 대상 서비스가 먼저, 제휴 체험이 그 뒤다 */
function catalogStatements(
  guardedServices: readonly GuardedServiceSeed[],
  timeline: Timeline,
): { items: SeedItem[]; statements: string[] } {
  const { now, nowMs, today } = timeline;
  const items: SeedItem[] = [];
  const statements: string[] = [];

  for (const service of guardedServices) {
    const id = itemId(service.seedKey);
    items.push({
      ...service,
      id,
      bufferApplied: service.isGlobalTimeZoneBufferRequired,
      featured: false,
      sponsoredIndex: null,
    });
    statements.push(
      catalogItemStatement(service, {
        id,
        kind: 'GUARDED_SERVICE',
        logoUrl: service.logoUrl ?? null,
        signupUrl: service.signupUrl ?? null,
        ownerPartnerId: null,
        lastVerifiedAt: service.lastVerifiedAt,
        publishedAt: now,
        featuredOrder: null,
        now,
      }),
      ...fillLogoStatements(id, service.logoUrl ?? null),
    );
  }

  DEMO_SPONSORED_TRIALS.forEach((trial, sponsoredIndex) => {
    const id = itemId(trial.seedKey);
    items.push({
      ...trial,
      id,
      bufferApplied: trial.isGlobalTimeZoneBufferRequired,
      featured: trial.featuredOrder !== undefined,
      sponsoredIndex,
    });
    statements.push(
      catalogItemStatement(trial, {
        id,
        kind: 'SPONSORED_TRIAL',
        logoUrl: trial.logoUrl ?? null,
        signupUrl: trial.signupUrl,
        ownerPartnerId: trial.ownerPartnerId,
        lastVerifiedAt: today,
        publishedAt: new Date(nowMs - trial.publishedDaysAgo * DAY_MS).toISOString(),
        featuredOrder: trial.featuredOrder ?? null,
        now,
      }),
      ...fillLogoStatements(id, trial.logoUrl ?? null),
    );
  });
  return { items, statements };
}

/**
 * 한 항목·한 달의 체험 기록과 ExitPoll 응답, 그리고 `MISSED_BILLED` 기록의 결제 확인 알림 행.
 * `MISSED_BILLED`는 비종료 상태라 00:10 배치가 `BILLING_CHECK`가 없는 기록마다 `PENDING` 알림을 만든다.
 * 건너뛴(`SKIPPED`) 행을 미리 두면 배치의 `NOT EXISTS` 조건에서 제외돼 시드 기록을 건드리지 않는다.
 */
function trialRecordStatements(
  item: SeedItem,
  itemIndex: number,
  month: string,
  monthIndex: number,
  timeline: Timeline,
): string[] {
  const { capped, currentMonth, todayDay, lastBilledDay, dayOf } = timeline;
  const statements: string[] = [];
  const recordCount = 8 + ((itemIndex * 2 + monthIndex) % 3);

  for (let recordIndex = 0; recordIndex < recordCount; recordIndex += 1) {
    const outcome =
      OUTCOME_CYCLE[(recordIndex + itemIndex * 3 + monthIndex * 2) % OUTCOME_CYCLE.length];
    if (!outcome) continue;
    // 결제 이후 상태는 결제일 다음 날 00:10 KST 배치 이후에만 생기므로 결제일이 오늘보다 앞서야 한다(SPEC §5).
    // 이번 달에 그런 결제일이 없으면(매달 1일 등) 건너뛴다
    const billed = outcome.status === 'MISSED_BILLED' || outcome.status === 'BILLED_CONFIRMED';
    const lastBillingDay = billed ? lastBilledDay : todayDay;
    if (month === currentMonth && lastBillingDay < 1) continue;

    const billingDate = dayOf(month, 3 + recordIndex * 2, lastBillingDay);
    const startDate = addDays(billingDate, -item.defaultTrialDays);
    const safeEndDate = item.bufferApplied ? addDays(billingDate, -1) : billingDate;
    const attemptDate = laterOf(addDays(safeEndDate, -1), startDate);
    const attemptedAt = capped(kstInstant(attemptDate, 10, 0));
    const confirmedAt = capped(kstInstant(attemptDate, 11, 0));
    const batchAt = capped(kstInstant(addDays(billingDate, 1), 0, BATCH_MINUTE_OF_DAY));
    const id = `seed-trial-${item.seedKey}-${month}-${pad(recordIndex + 1)}`;
    const attempted = outcome.status === 'CANCELED_CONFIRMED' || outcome.reason !== undefined;
    const statusChangedAt =
      outcome.status === 'CANCELED_CONFIRMED'
        ? confirmedAt
        : outcome.status === 'KEPT'
          ? capped(kstInstant(attemptDate, 12, 0))
          : batchAt;

    statements.push(
      insert('trial_records', {
        id,
        user_id: userId(recordIndex),
        catalog_item_id: item.id,
        source: 'MANUAL_CATALOG_SELECT',
        start_date: startDate,
        trial_days: item.defaultTrialDays,
        buffer_applied: item.bufferApplied ? 1 : 0,
        billing_date: billingDate,
        safe_end_date: safeEndDate,
        status: outcome.status,
        exit_reason: outcome.reason ?? null,
        cancel_attempted_at: attempted ? attemptedAt : null,
        confirmed_at: outcome.status === 'CANCELED_CONFIRMED' ? confirmedAt : null,
        // 안전 만료일까지 확정했으므로 그 시점의 월 요금이다(SPEC §8)
        saved_amount: outcome.status === 'CANCELED_CONFIRMED' ? item.monthlyPrice : null,
        status_changed_at: statusChangedAt,
        created_at: capped(kstInstant(startDate, 10, 0)),
      }),
    );
    if (outcome.reason) {
      statements.push(
        insert(
          'exit_poll_responses',
          {
            trial_record_id: id,
            catalog_item_id: item.id,
            service_category: item.serviceCategory,
            reason: outcome.reason,
            responded_at: attemptedAt,
          },
          'trial_record_id',
        ),
      );
    }
    if (outcome.status === 'MISSED_BILLED') {
      statements.push(
        insert('notification_schedules', {
          id: `seed-notif-${id}`,
          trial_record_id: id,
          kind: 'BILLING_CHECK',
          slot: 'BILLING_CHECK',
          variant: 'REGULAR',
          safe_end_date: safeEndDate,
          send_at: kstInstant(addDays(billingDate, 1), 10, 0),
          status: 'SKIPPED',
        }),
      );
    }
  }
  return statements;
}

/** 한 제휴 체험·한 달의 노출·클릭. 노출은 사용자·항목·위치당 하루 1건이다(D-17) */
function featuredEventStatements(item: SeedItem, month: string, timeline: Timeline): string[] {
  if (item.sponsoredIndex === null) return [];
  const { capped, dayOf, todayDay } = timeline;
  const statements: string[] = [];
  const event = (
    placement: 'LOUNGE' | 'FEATURED_SLOT' | 'ALTERNATIVE_MATCH_BANNER',
    type: 'IMPRESSION' | 'CLICK',
    userIndex: number,
    day: number,
  ): void => {
    statements.push(
      insert('featured_events', {
        id: `seed-event-${item.seedKey}-${month}-${placement}-${type}-${pad(userIndex + 1)}`,
        catalog_item_id: item.id,
        placement,
        type,
        user_id: userId(userIndex),
        occurred_at: capped(
          kstInstant(dayOf(month, day, todayDay), 10 + (userIndex % 5), type === 'CLICK' ? 30 : 0),
        ),
      }),
    );
  };

  for (let userIndex = 0; userIndex < DEMO_USER_COUNT; userIndex += 1) {
    event('LOUNGE', 'IMPRESSION', userIndex, 2 + userIndex);
    if (userIndex % 3 === 0) event('LOUNGE', 'CLICK', userIndex, 2 + userIndex);
    if (item.featured && userIndex < 8) {
      event('FEATURED_SLOT', 'IMPRESSION', userIndex, 1 + userIndex);
      if (userIndex % 4 === 0) event('FEATURED_SLOT', 'CLICK', userIndex, 1 + userIndex);
    }
  }
  // 대안 매칭 배너는 사용자당 7일 1회라(SPEC §11) 항목마다 서로 다른 사용자에게만 보여 준다
  for (let k = 0; k < BANNER_USERS_PER_ITEM; k += 1) {
    const userIndex = item.sponsoredIndex * BANNER_USERS_PER_ITEM + k;
    event('ALTERNATIVE_MATCH_BANNER', 'IMPRESSION', userIndex, 5 + k);
    if (k === 0) event('ALTERNATIVE_MATCH_BANNER', 'CLICK', userIndex, 5 + k);
  }
  return statements;
}

/**
 * 시연 시드 SQL을 만든다. 한 줄에 문장 하나다.
 * N5 확인 GuardedService(`guardedServices`)와 발표용 가상 GuardedService 8개를 함께 넣는다.
 * 직전 달과 이번 달(오늘까지) 코호트의 종료·결제 이후 상태 기록만 만든다. 진행 중 기록(TRACKING·CANCEL_ATTEMPTED)은 없고,
 * 비종료 상태인 MISSED_BILLED에는 건너뛴 결제 확인 알림을 함께 둬 알림·Cron이 시드 기록을 건드리지 않는다.
 */
export function buildDemoSeedSql(options: SeedOptions): string[] {
  if (DEMO_SPONSORED_TRIALS.length * BANNER_USERS_PER_ITEM > DEMO_USER_COUNT) {
    throw new Error('시연 사용자 수가 제휴 체험 수 × 배너 노출 사용자 수보다 적습니다');
  }
  const timeline = createTimeline(options.now);
  // 가상 서비스의 확인일은 시드를 넣은 날이다. N5 항목과 같은 검증기·seedKey 중복 검사를 거친다
  const demoGuarded = (options.demoGuardedServices ?? DEMO_GUARDED_SERVICES).map((service) => ({
    ...service,
    lastVerifiedAt: timeline.today,
  }));
  const guardedServices = [...options.guardedServices, ...demoGuarded];
  assertGuardedServices(guardedServices, timeline.today);

  const { items, statements: catalog } = catalogStatements(guardedServices, timeline);
  const records = items.flatMap((item, itemIndex) =>
    timeline.months.flatMap((month, monthIndex) => [
      ...trialRecordStatements(item, itemIndex, month, monthIndex, timeline),
      ...featuredEventStatements(item, month, timeline),
    ]),
  );
  return [...partnerAndUserStatements(timeline.now), ...catalog, ...records];
}
