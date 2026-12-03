import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import type { components } from '../../src/shared/api-types';
import { seedItem } from '../support/catalog-seed';
import { buildLoginApp, loginAs, ORIGIN } from '../support/http-login';
import { insertUser } from '../support/user-seed';

type ChurnReport = components['schemas']['ChurnReport'];
type Problem = components['schemas']['Problem'];
type Built = ReturnType<typeof buildLoginApp>;

async function loginWithRole(built: Built, role: 'USER' | 'OPERATOR') {
  const { cookie } = await loginAs(built, { kakaoId: `k-churn-${role}` });
  await env.DB.prepare('UPDATE users SET role = ? WHERE kakao_id = ?')
    .bind(role, `k-churn-${role}`)
    .run();
  return cookie;
}

function get(built: Built, query: string, cookie?: string) {
  return built.app.request(`${ORIGIN}/api/admin/churn-report${query}`, {
    headers: { ...(cookie && { Cookie: cookie }), Origin: ORIGIN },
  });
}

describe('BA 이탈 분석 리포트 API [S37][T63]', () => {
  it('운영자는 항목·월의 리포트를 받고 응답은 캐시되지 않는다', async () => {
    const built = buildLoginApp();
    const item = await seedItem(built.catalog, 'PUBLISHED', {
      defaultTrialDays: 7,
      isGlobalTimeZoneBufferRequired: false,
      serviceCategory: 'ETC',
    });
    const userId = await insertUser();
    const record = await built.trialTracking.createTrialRecord({ userId, catalogItemId: item.id });
    await built.trialTracking.startCancelAttempt({
      userId,
      trialRecordId: record.id,
      exitReason: 'PRICE_BURDEN',
    });
    const operator = await loginWithRole(built, 'OPERATOR');

    // 이 앱의 시계는 2026-11-02라 체험 7일의 BillingDate는 11월이다
    const res = await get(built, `?catalogItemId=${item.id}&month=2026-11`, operator);

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const body = (await res.json()) as ChurnReport;
    expect(body).toMatchObject({
      catalogItemId: item.id,
      month: '2026-11',
      metrics: { total: 1, cancelAttemptRate: 1, responseCount: 1 },
      featured: { impressions: 0, clicks: 0 },
    });
    expect(JSON.stringify(body)).not.toContain(userId);
  });

  it('로그인하지 않으면 401, 일반 사용자는 403이다', async () => {
    const built = buildLoginApp();
    const item = await seedItem(built.catalog, 'PUBLISHED');
    const user = await loginWithRole(built, 'USER');

    const anonymous = await get(built, `?catalogItemId=${item.id}&month=2026-12`);
    const forbidden = await get(built, `?catalogItemId=${item.id}&month=2026-12`, user);

    expect(anonymous.status).toBe(401);
    expect(forbidden.status).toBe(403);
  });

  it('잘못된 월·누락된 항목은 400, 없는 항목은 404다', async () => {
    const built = buildLoginApp();
    const item = await seedItem(built.catalog, 'PUBLISHED');
    const operator = await loginWithRole(built, 'OPERATOR');

    const badMonth = await get(built, `?catalogItemId=${item.id}&month=2026-13`, operator);
    const outOfRange = await get(built, `?catalogItemId=${item.id}&month=0050-01`, operator);
    const lastMonth = await get(built, `?catalogItemId=${item.id}&month=9999-12`, operator);
    const noMonth = await get(built, `?catalogItemId=${item.id}`, operator);
    const noItem = await get(built, '?month=2026-12', operator);
    const unknown = await get(built, '?catalogItemId=없는-id&month=2026-12', operator);

    expect(badMonth.status).toBe(400);
    expect(((await badMonth.json()) as Problem).code).toBe('VALIDATION_FAILED');
    expect(outOfRange.status).toBe(400);
    expect(lastMonth.status).toBe(400);
    expect(noMonth.status).toBe(400);
    expect(noItem.status).toBe(400);
    expect(unknown.status).toBe(404);
  });
});
