import { env } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';
import type { components } from '../../src/shared/api-types';
import { seedItem } from '../support/catalog-seed';
import { buildLoginApp, loginAs, ORIGIN } from '../support/http-login';

type PublicView = components['schemas']['CatalogItemPublicView'];
type Problem = components['schemas']['Problem'];
type Built = ReturnType<typeof buildLoginApp>;

beforeEach(async () => {
  await env.DB.prepare('UPDATE catalog_items SET featured_order = NULL').run();
});

async function loginWithRole(built: Built, role: 'USER' | 'OPERATOR') {
  const { cookie, userId } = await loginAs(built, { kakaoId: `k-featured-${role}` });
  await env.DB.prepare('UPDATE users SET role = ? WHERE id = ?').bind(role, userId).run();
  return cookie;
}

function call(built: Built, method: string, path: string, cookie?: string, body?: unknown) {
  return built.app.request(`${ORIGIN}${path}`, {
    method,
    headers: {
      ...(cookie && { Cookie: cookie }),
      Origin: ORIGIN,
      'Content-Type': 'application/json',
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
}

const sponsored = (built: Built, name: string) =>
  seedItem(built.catalog, 'PUBLISHED', { kind: 'SPONSORED_TRIAL', name });

describe('CM 라운지·피처드 슬롯 API [S3][T60]', () => {
  it('V-02 로그인 없이 라운지와 슬롯을 조회하고 관리 필드는 나가지 않는다', async () => {
    const built = buildLoginApp();
    const item = await sponsored(built, `라운지-${crypto.randomUUID().slice(0, 8)}`);
    await built.catalog.setFeaturedSlots({ userId: 'op' }, [item.id]);

    const lounge = await call(built, 'GET', '/api/lounge');
    const slots = await call(built, 'GET', '/api/featured-slots');

    for (const res of [lounge, slots]) {
      const text = await res.clone().text();
      const body = (await res.json()) as { items: PublicView[] };
      expect(res.status).toBe(200);
      expect(body.items.map((entry) => entry.id)).toContain(item.id);
      expect(text).not.toContain('escapeLink');
      expect(text).not.toContain('ownerPartnerId');
    }
  });

  it('운영자는 PUT /api/admin/featured-slots로 슬롯을 지정하고, 일반 사용자·비로그인은 막힌다', async () => {
    const built = buildLoginApp();
    const [a, b] = [await sponsored(built, '가'), await sponsored(built, '나')];
    const operator = await loginWithRole(built, 'OPERATOR');

    const ok = await call(built, 'PUT', '/api/admin/featured-slots', operator, {
      catalogItemIds: [b.id, a.id],
    });
    const anonymous = await call(built, 'PUT', '/api/admin/featured-slots', undefined, {
      catalogItemIds: [],
    });

    expect(ok.status).toBe(200);
    expect(((await ok.json()) as { items: PublicView[] }).items.map((i) => i.id)).toEqual([
      b.id,
      a.id,
    ]);
    expect(anonymous.status).toBe(401);
  });

  it('일반 사용자(USER)는 슬롯을 지정할 수 없다 (403)', async () => {
    const built = buildLoginApp();
    const item = await sponsored(built, '다');
    const user = await loginWithRole(built, 'USER');

    const res = await call(built, 'PUT', '/api/admin/featured-slots', user, {
      catalogItemIds: [item.id],
    });

    expect(res.status).toBe(403);
    expect(await built.catalog.listFeaturedSlots()).toEqual([]);
  });

  it('슬롯 지정 본문이 틀리면(4개, 문자열이 아닌 값, 알 수 없는 필드) 400 VALIDATION_FAILED다', async () => {
    const built = buildLoginApp();
    const operator = await loginWithRole(built, 'OPERATOR');

    for (const body of [
      { catalogItemIds: ['1', '2', '3', '4'] },
      { catalogItemIds: [1] },
      { catalogItemIds: [], extra: true },
      {},
    ]) {
      const res = await call(built, 'PUT', '/api/admin/featured-slots', operator, body);
      expect(res.status).toBe(400);
      expect(((await res.json()) as Problem).code).toBe('VALIDATION_FAILED');
    }
  });
});

describe('BA FeaturedEvent API [S3][T60]', () => {
  it('노출은 201로 기록하고 같은 날 반복은 200 recorded=false, 클릭은 매번 201이다', async () => {
    const built = buildLoginApp();
    const item = await sponsored(built, '이벤트');
    const { cookie } = await loginAs(built, { kakaoId: 'k-featured-event' });
    const impression = { catalogItemId: item.id, placement: 'LOUNGE', type: 'IMPRESSION' };
    const click = { ...impression, type: 'CLICK' };

    const first = await call(built, 'POST', '/api/featured-events', cookie, impression);
    const again = await call(built, 'POST', '/api/featured-events', cookie, impression);
    const click1 = await call(built, 'POST', '/api/featured-events', cookie, click);
    const click2 = await call(built, 'POST', '/api/featured-events', cookie, click);

    expect([first.status, again.status, click1.status, click2.status]).toEqual([
      201, 200, 201, 201,
    ]);
    expect(await first.json()).toEqual({ recorded: true });
    expect(await again.json()).toEqual({ recorded: false });
  });

  it('로그인이 없으면 401, 잘못된 placement는 400, 보이지 않는 항목은 404다', async () => {
    const built = buildLoginApp();
    const item = await sponsored(built, '검증');
    const hidden = await seedItem(built.catalog, 'SUBMITTED');
    const { cookie } = await loginAs(built, { kakaoId: 'k-featured-invalid' });
    const body = { catalogItemId: item.id, placement: 'LOUNGE', type: 'IMPRESSION' };

    const anonymous = await call(built, 'POST', '/api/featured-events', undefined, body);
    const badPlacement = await call(built, 'POST', '/api/featured-events', cookie, {
      ...body,
      placement: 'HOME',
    });
    const notVisible = await call(built, 'POST', '/api/featured-events', cookie, {
      ...body,
      catalogItemId: hidden.id,
    });

    expect(anonymous.status).toBe(401);
    expect(badPlacement.status).toBe(400);
    expect(notVisible.status).toBe(404);
  });
});

describe('BA 대안 매칭 API [S33][S36][T62]', () => {
  /** 로그인한 사용자가 방어 대상 서비스를 해지 확정까지 끝낸다 */
  async function canceledRecord(built: Built, kakaoId: string, exitReason = 'PRICE_BURDEN') {
    const { cookie, userId } = await loginAs(built, { kakaoId });
    const from = await seedItem(built.catalog, 'PUBLISHED');
    const record = await built.trialTracking.createTrialRecord({ userId, catalogItemId: from.id });
    const ref = { userId, trialRecordId: record.id };
    await built.trialTracking.startCancelAttempt({
      ...ref,
      exitReason: exitReason as 'PRICE_BURDEN',
    });
    await built.trialTracking.confirmCancel(ref);
    return { cookie, ref };
  }

  beforeEach(async () => {
    await env.DB.prepare(
      "UPDATE catalog_items SET publication_status = 'UNPUBLISHED' WHERE kind = 'SPONSORED_TRIAL'",
    ).run();
  });

  it('해지 확정한 본인 기록이면 200 { item }으로 공개 필드만 돌려주고 한 번만 보인다', async () => {
    const built = buildLoginApp();
    const alt = await sponsored(built, '대안');
    const { cookie, ref } = await canceledRecord(built, 'k-alt-owner');
    const path = `/api/trials/${ref.trialRecordId}/alternative-match`;

    const first = await call(built, 'POST', path, cookie);
    const text = await first.clone().text();
    const second = await call(built, 'POST', path, cookie);

    expect(first.status).toBe(200);
    expect(((await first.json()) as { item: PublicView }).item.id).toBe(alt.id);
    expect(text).not.toContain('escapeLink');
    expect(text).not.toContain('ownerPartnerId');
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual({ item: null });
  });

  it('SHORT_TERM_GOAL_MET 사유는 200 { item: null }이다', async () => {
    const built = buildLoginApp();
    await sponsored(built, '대안2');
    const { cookie, ref } = await canceledRecord(built, 'k-alt-short', 'SHORT_TERM_GOAL_MET');

    const res = await call(
      built,
      'POST',
      `/api/trials/${ref.trialRecordId}/alternative-match`,
      cookie,
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ item: null });
  });

  it('로그인이 없으면 401, 남의 기록이나 없는 기록은 404다', async () => {
    const built = buildLoginApp();
    await sponsored(built, '대안3');
    const owner = await canceledRecord(built, 'k-alt-a');
    const other = await loginAs(built, { kakaoId: 'k-alt-b' });
    const path = `/api/trials/${owner.ref.trialRecordId}/alternative-match`;

    const anonymous = await call(built, 'POST', path);
    const foreign = await call(built, 'POST', path, other.cookie);
    const missing = await call(built, 'POST', '/api/trials/nope/alternative-match', other.cookie);

    expect([anonymous.status, foreign.status, missing.status]).toEqual([401, 404, 404]);
  });

  it('배너 노출 뒤 클릭은 POST /api/featured-events로 기록하고, 노출은 이 API로 기록할 수 없다', async () => {
    const built = buildLoginApp();
    await sponsored(built, '대안4');
    const { cookie, ref } = await canceledRecord(built, 'k-alt-click');
    const shown = (await (
      await call(built, 'POST', `/api/trials/${ref.trialRecordId}/alternative-match`, cookie)
    ).json()) as { item: PublicView };
    const body = {
      catalogItemId: shown.item.id,
      placement: 'ALTERNATIVE_MATCH_BANNER',
      type: 'CLICK',
    };

    const click = await call(built, 'POST', '/api/featured-events', cookie, body);
    const impression = await call(built, 'POST', '/api/featured-events', cookie, {
      ...body,
      type: 'IMPRESSION',
    });

    expect(click.status).toBe(201);
    expect(impression.status).toBe(400);
  });
});
