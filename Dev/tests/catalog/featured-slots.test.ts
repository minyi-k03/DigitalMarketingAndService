import { env } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';
import { createCatalogService } from '../../src/worker/modules/catalog';
import { DomainError } from '../../src/worker/platform/errors';
import { operator, seedItem } from '../support/catalog-seed';
import { FakeClock } from '../support/fake-clock';

function setup() {
  const clock = new FakeClock('2026-12-02T01:00:00.000Z');
  const catalog = createCatalogService({ db: env.DB, clock });
  const sponsored = (name: string) =>
    seedItem(catalog, 'PUBLISHED', { kind: 'SPONSORED_TRIAL', name });
  return { clock, catalog, sponsored };
}

const idsOf = (items: { id: string }[]) => items.map((item) => item.id);

// featured_order는 전체에서 유일하므로 테스트마다 슬롯을 비운다
beforeEach(async () => {
  await env.DB.prepare('UPDATE catalog_items SET featured_order = NULL').run();
});

describe('CM 피처드 슬롯 구성 [S3][T60]', () => {
  it('V-02 운영자가 지정한 항목과 순서대로 슬롯이 나온다', async () => {
    const { catalog, sponsored } = setup();
    const [a, b, c] = [await sponsored('가'), await sponsored('나'), await sponsored('다')];

    await catalog.setFeaturedSlots(operator, [c.id, a.id, b.id]);

    expect(idsOf(await catalog.listFeaturedSlots())).toEqual([c.id, a.id, b.id]);
  });

  it('다시 지정하면 이전 지정은 모두 대체된다 (같은 순서 번호를 다른 항목이 써도 된다)', async () => {
    const { catalog, sponsored } = setup();
    const [a, b, c] = [await sponsored('가'), await sponsored('나'), await sponsored('다')];
    await catalog.setFeaturedSlots(operator, [a.id, b.id]);

    await catalog.setFeaturedSlots(operator, [c.id, a.id]);

    expect(idsOf(await catalog.listFeaturedSlots())).toEqual([c.id, a.id]);
  });

  it('빈 목록을 지정하면 슬롯이 비워진다', async () => {
    const { catalog, sponsored } = setup();
    await catalog.setFeaturedSlots(operator, [(await sponsored('가')).id]);

    await catalog.setFeaturedSlots(operator, []);

    expect(await catalog.listFeaturedSlots()).toEqual([]);
  });

  it('슬롯 수(기본 3)를 넘기거나 같은 항목을 두 번 넣으면 VALIDATION_FAILED이고 기존 슬롯은 그대로다', async () => {
    const { catalog, sponsored } = setup();
    const [a, b, c, d] = [
      await sponsored('가'),
      await sponsored('나'),
      await sponsored('다'),
      await sponsored('라'),
    ];
    await catalog.setFeaturedSlots(operator, [a.id]);

    for (const ids of [
      [a.id, b.id, c.id, d.id],
      [b.id, b.id],
    ]) {
      await expect(catalog.setFeaturedSlots(operator, ids)).rejects.toMatchObject({
        code: 'VALIDATION_FAILED',
      });
    }

    expect(idsOf(await catalog.listFeaturedSlots())).toEqual([a.id]);
  });

  it('PUBLISHED SponsoredTrial이 아니거나 없는 항목은 VALIDATION_FAILED이고 기존 슬롯은 그대로다', async () => {
    const { catalog, sponsored } = setup();
    const keep = await sponsored('유지');
    await catalog.setFeaturedSlots(operator, [keep.id]);
    const guarded = await seedItem(catalog, 'PUBLISHED');
    const submitted = await seedItem(catalog, 'SUBMITTED');
    const unpublished = await seedItem(catalog, 'UNPUBLISHED', { kind: 'SPONSORED_TRIAL' });

    for (const id of [guarded.id, submitted.id, unpublished.id, 'no-such-item']) {
      const error = await catalog.setFeaturedSlots(operator, [keep.id, id]).catch((e) => e);
      expect(error).toBeInstanceOf(DomainError);
      expect(error).toMatchObject({ code: 'VALIDATION_FAILED' });
    }

    expect(idsOf(await catalog.listFeaturedSlots())).toEqual([keep.id]);
  });

  it('슬롯에 있던 항목의 게시가 중단되면 슬롯 목록에서 빠진다', async () => {
    const { catalog, sponsored } = setup();
    const [a, b] = [await sponsored('가'), await sponsored('나')];
    await catalog.setFeaturedSlots(operator, [a.id, b.id]);

    await catalog.changePublicationStatus(operator, a.id, 'UNPUBLISHED');

    expect(idsOf(await catalog.listFeaturedSlots())).toEqual([b.id]);
  });
});
