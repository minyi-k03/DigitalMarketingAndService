import { toUtcInstant } from '../../../../shared/kst-date';
import { DomainError } from '../../../platform/errors';
import { newId } from '../../../platform/id';
import type { CatalogActor, CatalogDeps } from '../deps';
import { detectLogoImageType, MAX_LOGO_BYTES } from '../domain/logo-image';
import {
  insertChangeLogStatement,
  updateLogoUrlStatement,
  type CatalogItem,
} from '../infra/catalog-repo';
import { getAdminCatalogItem } from './admin';

// 로고는 Worker 경로 `/logos/{항목 id}/{무작위 id}.{확장자}`로 제공한다 (SPEC §2, T11).
// 저장소 키는 맨 앞 `/`만 뺀 같은 문자열이다.
const logoUrlOfKey = (key: string) => `/${key}`;
const logoKeyOfUrl = (logoUrl: string) =>
  logoUrl.startsWith('/logos/') ? logoUrl.slice(1) : undefined;

const invalidLogo = (message: string) =>
  new DomainError('VALIDATION_FAILED', '로고 파일이 올바르지 않습니다', {
    errors: [{ field: 'logo', message }],
  });

/**
 * 로고를 저장하고 `logoUrl`을 바꾼다. 업로드마다 새 키를 만들어 캐시를 무효화할 필요가 없고,
 * 바뀐 값은 변경 이력(SPEC §16)에 남긴다. 이전 파일은 DB 반영 뒤 지운다(실패해도 업로드는 성공이다).
 * 읽은 뒤 다른 운영자가 먼저 로고를 바꿨으면 `CONFLICT`이고 방금 올린 파일은 지운다.
 */
export async function uploadLogo(
  deps: CatalogDeps,
  actor: CatalogActor,
  id: string,
  file: Uint8Array,
): Promise<CatalogItem> {
  const blobs = deps.blobs;
  if (!blobs) throw new DomainError('SERVICE_UNAVAILABLE', '로고 저장소가 설정되지 않았습니다');

  const before = await getAdminCatalogItem(deps, id);
  if (file.byteLength === 0) throw invalidLogo('빈 파일입니다');
  if (file.byteLength > MAX_LOGO_BYTES) throw invalidLogo('파일은 512KB 이하여야 합니다');
  const type = detectLogoImageType(file);
  if (!type) throw invalidLogo('PNG, JPEG, WebP 형식만 올릴 수 있습니다');

  const key = `logos/${id}/${newId()}.${type.extension}`;
  const logoUrl = logoUrlOfKey(key);
  // Uint8Array가 더 큰 버퍼의 일부일 수 있어 복사본의 buffer가 곧 파일이 되게 맞춘다
  await blobs.put(key, file.slice().buffer, type.contentType);

  const now = toUtcInstant(deps.clock.now());
  let applied: boolean;
  try {
    const [update] = await deps.db.batch([
      updateLogoUrlStatement(deps.db, {
        id,
        from: before.logoUrl ?? null,
        logoUrl,
        nowIso: now,
      }),
      insertChangeLogStatement(
        deps.db,
        {
          id: newId(),
          catalogItemId: id,
          changedBy: actor.userId,
          changedAt: now,
          changes: [
            {
              field: 'logoUrl',
              ...(before.logoUrl !== undefined && { before: before.logoUrl }),
              after: logoUrl,
            },
          ],
          appliedToActiveRecords: false,
        },
        { onlyIfPreviousChanged: true },
      ),
    ]);
    applied = update?.meta.changes === 1;
  } catch (error) {
    // DB에 반영되지 않았으니 방금 올린 파일은 어디에서도 참조되지 않는다
    await blobs.delete(key).catch(() => undefined);
    throw error;
  }
  if (!applied) {
    await blobs.delete(key).catch(() => undefined);
    throw new DomainError(
      'CONFLICT',
      '다른 변경이 먼저 반영되었습니다. 새로고침 후 다시 시도하세요',
    );
  }

  const previousKey = before.logoUrl === undefined ? undefined : logoKeyOfUrl(before.logoUrl);
  if (previousKey) await blobs.delete(previousKey).catch(() => undefined);
  return { ...before, logoUrl };
}
