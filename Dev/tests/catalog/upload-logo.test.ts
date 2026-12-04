import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCatalogService } from '../../src/worker/modules/catalog';
import { catalogInput } from '../support/catalog-fixtures';
import { FakeBlobStore } from '../support/fake-blob-store';
import { FakeClock } from '../support/fake-clock';

const operator = { userId: 'operator-1', role: 'OPERATOR' } as const;

// 파일 앞부분(매직 바이트)만 맞춘 최소 이미지. 형식 판별은 이 앞부분으로 한다
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]);
// "RIFF" + 크기 4바이트 + "WEBP"
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56]);

const MAX_LOGO_BYTES = 512 * 1024;

function setup() {
  const clock = new FakeClock('2026-11-02T01:00:00.000Z');
  const blobs = new FakeBlobStore();
  const catalog = createCatalogService({ db: env.DB, clock, blobs });
  return { clock, blobs, catalog };
}

describe('CM 로고 업로드 [T11]', () => {
  it('PNG를 올리면 logoUrl이 /logos/ 경로로 바뀌고 파일이 저장된다', async () => {
    const { catalog, blobs } = setup();
    const item = await catalog.createCatalogItem(operator, catalogInput());

    const updated = await catalog.uploadLogo(operator, item.id, PNG);

    expect(updated.logoUrl).toMatch(new RegExp(`^/logos/${item.id}/[0-9a-f-]+\\.png$`));
    expect(blobs.keys()).toEqual([updated.logoUrl!.slice(1)]);
    const stored = await blobs.get(updated.logoUrl!.slice(1));
    expect(stored?.contentType).toBe('image/png');
    // 공개·관리 조회에서도 같은 값이 보인다
    expect((await catalog.getAdminCatalogItem(item.id)).logoUrl).toBe(updated.logoUrl);
  });

  it.each([
    ['JPEG', JPEG, 'jpg', 'image/jpeg'],
    ['WebP', WEBP, 'webp', 'image/webp'],
  ])('%s도 받고 형식에 맞는 확장자·Content-Type으로 저장한다', async (_name, bytes, ext, type) => {
    const { catalog, blobs } = setup();
    const item = await catalog.createCatalogItem(operator, catalogInput());

    const updated = await catalog.uploadLogo(operator, item.id, bytes);

    expect(updated.logoUrl).toMatch(new RegExp(`\\.${ext}$`));
    expect((await blobs.get(updated.logoUrl!.slice(1)))?.contentType).toBe(type);
  });

  it('허용하지 않는 형식(GIF, SVG 텍스트)은 VALIDATION_FAILED이고 아무것도 저장하지 않는다', async () => {
    const { catalog, blobs } = setup();
    const item = await catalog.createCatalogItem(operator, catalogInput());
    const gif = new TextEncoder().encode('GIF89a.....');
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');

    for (const bytes of [gif, svg, new Uint8Array(0)]) {
      await expect(catalog.uploadLogo(operator, item.id, bytes)).rejects.toMatchObject({
        code: 'VALIDATION_FAILED',
        extensions: { errors: [expect.objectContaining({ field: 'logo' })] },
      });
    }
    expect(blobs.keys()).toEqual([]);
    expect((await catalog.getAdminCatalogItem(item.id)).logoUrl).toBeUndefined();
  });

  it('512KB를 넘으면 VALIDATION_FAILED, 정확히 512KB는 받는다', async () => {
    const { catalog } = setup();
    const item = await catalog.createCatalogItem(operator, catalogInput());
    const sized = (length: number) => {
      const bytes = new Uint8Array(length);
      bytes.set(PNG);
      return bytes;
    };

    await expect(
      catalog.uploadLogo(operator, item.id, sized(MAX_LOGO_BYTES + 1)),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    await expect(
      catalog.uploadLogo(operator, item.id, sized(MAX_LOGO_BYTES)),
    ).resolves.toMatchObject({ id: item.id });
  });

  it('로고 저장소가 없으면 SERVICE_UNAVAILABLE이다 (production R2 미설정)', async () => {
    const clock = new FakeClock('2026-11-02T01:00:00.000Z');
    const catalog = createCatalogService({ db: env.DB, clock });
    const item = await catalog.createCatalogItem(operator, catalogInput());

    await expect(catalog.uploadLogo(operator, item.id, PNG)).rejects.toMatchObject({
      code: 'SERVICE_UNAVAILABLE',
    });
  });

  it('읽은 뒤 다른 운영자가 먼저 로고를 바꿨으면 CONFLICT이고, 방금 올린 파일은 지우며 이력도 남기지 않는다', async () => {
    const { catalog, blobs, clock } = setup();
    const item = await catalog.createCatalogItem(operator, catalogInput());
    const other = await catalog.uploadLogo(operator, item.id, PNG);
    clock.advanceBy(60 * 1000);
    // 업로드가 저장소에 쓰는 사이에 다른 운영자가 DB의 로고를 바꾼 상황을 만든다
    const racing = new FakeBlobStore();
    const original = racing.put.bind(racing);
    racing.put = async (key, bytes, contentType) => {
      await original(key, bytes, contentType);
      await env.DB.prepare('UPDATE catalog_items SET logo_url = ? WHERE id = ?')
        .bind('/logos/other/winner.png', item.id)
        .run();
    };
    const racingCatalog = createCatalogService({ db: env.DB, clock, blobs: racing });

    await expect(racingCatalog.uploadLogo(operator, item.id, JPEG)).rejects.toMatchObject({
      code: 'CONFLICT',
    });

    expect(racing.keys()).toEqual([]);
    expect((await catalog.getAdminCatalogItem(item.id)).logoUrl).toBe('/logos/other/winner.png');
    const logoLogs = (await catalog.listChangeLogs(item.id)).filter((log) =>
      log.changes.some((c) => c.field === 'logoUrl'),
    );
    expect(logoLogs).toHaveLength(1);
    expect(blobs.keys()).toEqual([other.logoUrl!.slice(1)]);
  });

  it('없는 항목이면 NOT_FOUND이고 파일을 저장하지 않는다', async () => {
    const { catalog, blobs } = setup();

    await expect(catalog.uploadLogo(operator, 'no-such-item', PNG)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(blobs.keys()).toEqual([]);
  });

  it('업로드하면 logoUrl 변경 이력이 남고, 다시 올리면 이전 값이 before로 남으며 이전 파일은 지워진다', async () => {
    const { catalog, blobs, clock } = setup();
    const item = await catalog.createCatalogItem(operator, catalogInput());

    const first = await catalog.uploadLogo(operator, item.id, PNG);
    clock.advanceBy(5 * 60 * 1000);
    const second = await catalog.uploadLogo(operator, item.id, JPEG);

    expect(second.logoUrl).not.toBe(first.logoUrl);
    expect(blobs.keys()).toEqual([second.logoUrl!.slice(1)]);
    const logs = await catalog.listChangeLogs(item.id);
    const logoLogs = logs.filter((log) => log.changes.some((c) => c.field === 'logoUrl'));
    expect(logoLogs).toHaveLength(2);
    expect(logoLogs.map((log) => log.changes)).toEqual(
      expect.arrayContaining([
        [{ field: 'logoUrl', after: first.logoUrl }],
        [{ field: 'logoUrl', before: first.logoUrl, after: second.logoUrl }],
      ]),
    );
    expect(logoLogs.every((log) => log.changedBy === operator.userId)).toBe(true);
  });
});
