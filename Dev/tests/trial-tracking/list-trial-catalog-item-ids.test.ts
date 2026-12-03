import { describe, expect, it } from 'vitest';
import { seedItem } from '../support/catalog-seed';
import { buildTrialTracking } from '../support/trial-tracking';
import { insertUser } from '../support/user-seed';

const START = '2026-12-02T01:00:00.000Z';

describe('TT 기록을 가진 항목 조회 listTrialCatalogItemIds [S33][T62]', () => {
  it('상태와 관계없이 본인 기록이 있는 항목 ID를 중복 없이 돌려준다 (VOIDED 포함)', async () => {
    const { catalog, trialTracking } = buildTrialTracking(START);
    const a = await seedItem(catalog, 'PUBLISHED');
    const b = await seedItem(catalog, 'PUBLISHED');
    await seedItem(catalog, 'PUBLISHED'); // 기록 없는 항목
    const userId = await insertUser();
    await trialTracking.createTrialRecord({ userId, catalogItemId: a.id });
    const voided = await trialTracking.createTrialRecord({ userId, catalogItemId: b.id });
    await trialTracking.voidTrialRecord({ userId, trialRecordId: voided.id });
    await trialTracking.createTrialRecord({ userId, catalogItemId: b.id });

    const ids = await trialTracking.listTrialCatalogItemIds(userId);

    expect([...ids].sort()).toEqual([a.id, b.id].sort());
  });

  it('다른 사용자의 기록은 포함하지 않는다', async () => {
    const { catalog, trialTracking } = buildTrialTracking(START);
    const item = await seedItem(catalog, 'PUBLISHED');
    const owner = await insertUser();
    const other = await insertUser();
    await trialTracking.createTrialRecord({ userId: owner, catalogItemId: item.id });

    expect(await trialTracking.listTrialCatalogItemIds(other)).toEqual([]);
  });
});
