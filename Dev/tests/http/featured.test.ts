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
