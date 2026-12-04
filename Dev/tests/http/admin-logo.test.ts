import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { catalogInput } from '../support/catalog-fixtures';
import { FakeBlobStore } from '../support/fake-blob-store';
import { buildLoginApp, loginAs, ORIGIN } from '../support/http-login';

type Built = ReturnType<typeof buildLoginApp>;
type Role = 'USER' | 'OPERATOR' | 'ADMIN';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

async function loginWithRole(built: Built, role: Role) {
  const { cookie, userId } = await loginAs(built, { kakaoId: `k-admin-logo-${role}` });
  await env.DB.prepare('UPDATE users SET role = ? WHERE id = ?').bind(role, userId).run();
  return cookie;
}

async function createItem(built: Built) {
  const actor = { userId: 'seed-operator' };
  return built.catalog.createCatalogItem(actor, catalogInput());
}

function putLogo(
  built: Built,
  itemId: string,
  cookie: string | undefined,
  body: BodyInit,
  contentType = 'image/png',
) {
  return built.app.request(`${ORIGIN}/api/admin/catalog-items/${itemId}/logo`, {
    method: 'PUT',
    headers: {
      ...(cookie && { Cookie: cookie }),
      Origin: ORIGIN,
      'Content-Type': contentType,
    },
    body,
  });
}

describe('IA 로고 업로드 API [T11]', () => {
  it('OPERATOR가 PNG를 올리면 200과 logoUrl을 받고, 그 주소가 세션 없이 이미지로 열린다', async () => {
    const built = buildLoginApp({ blobs: new FakeBlobStore() });
    const cookie = await loginWithRole(built, 'OPERATOR');
    const item = await createItem(built);

    const put = await putLogo(built, item.id, cookie, PNG);
    const { logoUrl } = (await put.json()) as { logoUrl: string };

    expect(put.status).toBe(200);
    expect(logoUrl).toMatch(new RegExp(`^/logos/${item.id}/[0-9a-f-]+\\.png$`));

    // 로고는 공개 데이터다: 쿠키 없이 가져온다
    const get = await built.app.request(`${ORIGIN}${logoUrl}`);
    expect(get.status).toBe(200);
    expect(get.headers.get('Content-Type')).toBe('image/png');
    expect(get.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
    expect(get.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(new Uint8Array(await get.arrayBuffer())).toEqual(PNG);

    // 공개 카탈로그에도 같은 경로가 실린다
    const catalogRes = await built.app.request(`${ORIGIN}/api/catalog/${item.id}`);
    expect(await catalogRes.json()).toMatchObject({ logoUrl });
  });

  it('요청 Content-Type이 거짓이어도 파일 내용으로 판별한다 (PNG를 text/html로 보내도 image/png)', async () => {
    const built = buildLoginApp({ blobs: new FakeBlobStore() });
    const cookie = await loginWithRole(built, 'OPERATOR');
    const item = await createItem(built);

    const put = await putLogo(built, item.id, cookie, PNG, 'text/html');
    const { logoUrl } = (await put.json()) as { logoUrl: string };
    const get = await built.app.request(`${ORIGIN}${logoUrl}`);

    expect(put.status).toBe(200);
    expect(get.headers.get('Content-Type')).toBe('image/png');
  });

  it('허용하지 않는 형식과 512KB 초과는 400 problem+json이고, 저장되지 않는다', async () => {
    const blobs = new FakeBlobStore();
    const built = buildLoginApp({ blobs });
    const cookie = await loginWithRole(built, 'OPERATOR');
    const item = await createItem(built);

    const gif = await putLogo(
      built,
      item.id,
      cookie,
      new TextEncoder().encode('GIF89a..'),
      'image/gif',
    );
    const tooBig = new Uint8Array(512 * 1024 + 1);
    tooBig.set(PNG);
    const big = await putLogo(built, item.id, cookie, tooBig);

    for (const res of [gif, big]) {
      expect(res.status).toBe(400);
      expect(res.headers.get('Content-Type')).toContain('application/problem+json');
      expect(await res.json()).toMatchObject({
        code: 'VALIDATION_FAILED',
        errors: [expect.objectContaining({ field: 'logo' })],
      });
    }
    expect(blobs.keys()).toEqual([]);
  });

  it('Content-Length가 512KB를 넘으면 본문을 읽기 전에 400으로 거부한다', async () => {
    const blobs = new FakeBlobStore();
    const built = buildLoginApp({ blobs });
    const cookie = await loginWithRole(built, 'OPERATOR');
    const item = await createItem(built);

    const res = await built.app.request(`${ORIGIN}/api/admin/catalog-items/${item.id}/logo`, {
      method: 'PUT',
      headers: {
        Cookie: cookie,
        Origin: ORIGIN,
        'Content-Type': 'image/png',
        'Content-Length': String(10 * 1024 * 1024),
      },
      body: PNG,
    });

    expect(res.status).toBe(400);
    expect(blobs.keys()).toEqual([]);
  });

  it('Content-Length 없이 보내는 큰 본문도 512KB를 넘는 즉시 읽기를 멈추고 400으로 거부한다', async () => {
    const blobs = new FakeBlobStore();
    const built = buildLoginApp({ blobs });
    const cookie = await loginWithRole(built, 'OPERATOR');
    const item = await createItem(built);
    const chunk = new Uint8Array(64 * 1024);
    chunk.set(PNG);
    const TOTAL_CHUNKS = 200; // 12.5MB. 스트림 본문이라 Content-Length가 없다
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (pulled === TOTAL_CHUNKS) return controller.close();
        pulled += 1;
        controller.enqueue(chunk);
      },
    });

    const res = await built.app.request(`${ORIGIN}/api/admin/catalog-items/${item.id}/logo`, {
      method: 'PUT',
      headers: { Cookie: cookie, Origin: ORIGIN, 'Content-Type': 'image/png' },
      body,
      duplex: 'half',
    } as RequestInit);

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      errors: [expect.objectContaining({ field: 'logo' })],
    });
    expect(pulled).toBeLessThan(TOTAL_CHUNKS / 2);
    expect(blobs.keys()).toEqual([]);
  });

  it('USER는 403, 세션이 없으면 401이고 아무것도 저장하지 않는다', async () => {
    const blobs = new FakeBlobStore();
    const built = buildLoginApp({ blobs });
    const userCookie = await loginWithRole(built, 'USER');
    const item = await createItem(built);

    const asUser = await putLogo(built, item.id, userCookie, PNG);
    const anonymous = await putLogo(built, item.id, undefined, PNG);

    expect(asUser.status).toBe(403);
    expect(anonymous.status).toBe(401);
    expect(blobs.keys()).toEqual([]);
  });

  it('없는 항목은 404다', async () => {
    const built = buildLoginApp({ blobs: new FakeBlobStore() });
    const cookie = await loginWithRole(built, 'OPERATOR');

    const res = await putLogo(built, 'no-such-item', cookie, PNG);

    expect(res.status).toBe(404);
  });

  it('로고 저장소가 없는 환경(production R2 미설정)에서는 업로드도 조회도 503 problem+json이다', async () => {
    const built = buildLoginApp();
    const cookie = await loginWithRole(built, 'OPERATOR');
    const item = await createItem(built);

    const put = await putLogo(built, item.id, cookie, PNG);
    const get = await built.app.request(`${ORIGIN}/logos/${item.id}/abc.png`);

    for (const res of [put, get]) {
      expect(res.status).toBe(503);
      expect(res.headers.get('Content-Type')).toContain('application/problem+json');
      expect(await res.json()).toMatchObject({ code: 'SERVICE_UNAVAILABLE', status: 503 });
    }
  });

  it('없는 파일과 형식에 맞지 않는 경로는 404이고, 다른 경로로 저장소를 들여다볼 수 없다', async () => {
    const blobs = new FakeBlobStore();
    const built = buildLoginApp({ blobs });
    await blobs.put('secret/other.png', PNG.buffer.slice(0), 'image/png');

    for (const path of [
      '/logos/item-1/missing.png',
      '/logos/item-1/..%2F..%2Fsecret%2Fother.png',
      '/logos/item-1/file.svg',
      '/logos/item-1/file.png/extra',
    ]) {
      const res = await built.app.request(`${ORIGIN}${path}`);
      expect(res.status, path).toBe(404);
    }
  });
});
