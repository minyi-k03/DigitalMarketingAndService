import { env } from 'cloudflare:test';
import { expect } from 'vitest';
import { DISPATCH_CRON, MISSED_BILLED_CRON, runScheduled } from '../../src/worker/scheduled';
import { seedItem } from '../support/catalog-seed';
import type { CatalogItemInput } from '../support/catalog-fixtures';
import { buildLoginApp, loginAs, ORIGIN, silentLogger } from '../support/http-login';

// 시나리오 테스트(T33)는 사용자가 쓰는 HTTP 경로(`app.request`)와 Cron 핸들러(`runScheduled`)만으로 흐름을 진행한다.
// 알림 슬롯·ExitPoll 응답은 조회 API가 없어 `slotsOf`·`exitPollResponsesOf`(tests/support)로만 관찰한다.
// 경계에서 바꾸는 것은 FakeClock·FakeNotificationSender·FakeRecipientResolver·FakeKakaoOAuthClient뿐이고,
// 시각은 `clock.set`으로 Cron이 도는 시각까지 옮긴다.

// 시계는 `buildLoginApp`이 2026-11-02 10:00 KST로 시작한다. 기본 항목(글로벌, 30일)은 결제 예정일 12-02, 안전 만료일 12-01이다.

/** 배치는 모든 기록을 대상으로 하므로 앞선 시나리오의 기록이 처리 건수에 섞이지 않게 비운다 (알림·응답은 함께 지워진다) */
export async function clearTrialRecords() {
  await env.DB.prepare('DELETE FROM trial_records').run();
}

export type ScenarioApp = ReturnType<typeof buildLoginApp>;

/** 로그인한 사용자(카카오 '나에게 보내기' 수신처 있음)와 게시된 항목 하나 */
export async function startScenario(itemOverrides: Partial<CatalogItemInput> = {}) {
  const built = buildLoginApp();
  const kakaoId = `k-${crypto.randomUUID()}`;
  const { cookie, userId } = await loginAs(built, { kakaoId });
  built.recipients.set(userId, { channel: 'KAKAO_MEMO', accessToken: 'access-token' });
  const item = await seedItem(built.catalog, 'PUBLISHED', itemOverrides);
  // 시계를 세션 유효 기간 넘게 옮기는 시나리오에서는 사용자가 다시 로그인한다 (같은 카카오 계정 = 같은 사용자)
  const relogin = async () => (await loginAs(built, { kakaoId })).cookie;
  return { built, cookie, userId, item, relogin };
}

/** 사용자 요청. 상태를 바꾸는 요청에는 Origin을 붙인다 */
export function call(
  built: ScenarioApp,
  cookie: string,
  method: 'GET' | 'POST' | 'PATCH',
  path: string,
  body?: unknown,
) {
  return built.app.request(`${ORIGIN}${path}`, {
    method,
    headers: {
      Origin: ORIGIN,
      Cookie: cookie,
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
}

/** 경로 A·'이미 가입했어요'와 같은 `POST /api/trials`. 201을 확인하고 만든 기록을 돌려준다 */
export async function registerViaApi(
  built: ScenarioApp,
  cookie: string,
  body: { catalogItemId: string; startDate?: string; trialDays?: number },
) {
  const res = await call(built, cookie, 'POST', '/api/trials', body);
  expect(res.status).toBe(201);
  return (await res.json()) as { id: string };
}

/** 내 체험 상세 `GET /api/trials/{id}`. 시나리오 중간 상태를 사용자가 보는 경로로 확인한다 */
export async function trialViaApi(built: ScenarioApp, cookie: string, id: string) {
  const res = await call(built, cookie, 'GET', `/api/trials/${id}`);
  expect(res.status).toBe(200);
  return (await res.json()) as Record<string, unknown>;
}

/** `at` 시각에 Cron 한 번을 직접 호출한다 */
export async function runCron(
  built: ScenarioApp,
  cron: typeof DISPATCH_CRON | typeof MISSED_BILLED_CRON,
  at: string,
) {
  built.clock.set(at);
  await runScheduled(cron, {
    trialTracking: built.trialTracking,
    logger: silentLogger,
    canSend: true,
  });
}

export const dispatchAt = (built: ScenarioApp, at: string) => runCron(built, DISPATCH_CRON, at);
export const batchAt = (built: ScenarioApp, at: string) => runCron(built, MISSED_BILLED_CRON, at);

/** 지금까지 발송한 알림의 (종류, 슬롯, 변형, 링크) */
export function sentSummary(built: ScenarioApp) {
  return built.sender.calls.map(({ notification: n }) => ({
    kind: n.kind,
    slot: n.slot,
    variant: n.variant,
    link: n.link,
  }));
}
