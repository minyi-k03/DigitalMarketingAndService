import { Hono } from 'hono';
import { DomainError } from '../../platform/errors';
import type { AppEnv } from '../app-env';
import type { AppDeps } from '../deps';

// 로고 파일 이름은 업로드마다 만든 무작위 id + 확장자다. 형식에 맞지 않는 요청은 저장소를 조회하지 않는다.
const ITEM_ID = /^[A-Za-z0-9_-]+$/;
const FILE_NAME = /^[0-9a-f-]+\.(png|jpg|webp)$/;

// 공개 경로: 로고는 공개 데이터다 (SPEC §2, T11). 정적 자산보다 먼저 Worker로 오도록 wrangler `run_worker_first`에 등록돼 있다.
export const logoRoutes = ({ blobs }: Pick<AppDeps, 'blobs'>) =>
  new Hono<AppEnv>().get('/logos/:catalogItemId/:file', async (c) => {
    if (!blobs) throw new DomainError('SERVICE_UNAVAILABLE', '로고 저장소가 설정되지 않았습니다');
    const { catalogItemId, file } = c.req.param();
    if (!ITEM_ID.test(catalogItemId) || !FILE_NAME.test(file)) throw new DomainError('NOT_FOUND');

    const blob = await blobs.get(`logos/${catalogItemId}/${file}`);
    if (!blob) throw new DomainError('NOT_FOUND');
    // 파일 이름이 업로드마다 바뀌므로 내용이 바뀌지 않는다: 오래 캐시해도 된다
    return c.body(blob.body, 200, {
      'Content-Type': blob.contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
    });
  });
