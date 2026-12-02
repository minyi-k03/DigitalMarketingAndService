import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../app-env';
import type { AppDeps } from '../deps';
import { requireSession } from '../middleware/session';
import { validateJson } from '../validate';

// api/openapi.yaml POST /api/featured-events
const featuredEventBody = z.strictObject({
  catalogItemId: z.string().min(1),
  placement: z.enum(['LOUNGE', 'FEATURED_SLOT', 'ALTERNATIVE_MATCH_BANNER']),
  type: z.enum(['IMPRESSION', 'CLICK']),
});

export const featuredRoutes = ({
  identity,
  catalog,
  analytics,
}: Pick<AppDeps, 'identity' | 'catalog' | 'analytics'>) =>
  new Hono<AppEnv>()
    // 공개: 세션 없이 호출한다. 응답은 CatalogItemPublicView뿐이다 (SPEC §7, §16)
    .get('/api/lounge', async (c) => c.json({ items: await catalog.listLounge() }))
    .get('/api/featured-slots', async (c) => c.json({ items: await catalog.listFeaturedSlots() }))
    // 노출·클릭 기록. 새 기록은 201, 같은 날 중복 노출은 기록 없이 200 (SPEC §11)
    .post(
      '/api/featured-events',
      requireSession(identity),
      validateJson(featuredEventBody),
      async (c) => {
        const receipt = await analytics.recordFeaturedEvent({
          userId: c.get('user').userId,
          ...c.req.valid('json'),
        });
        return c.json(receipt, receipt.recorded ? 201 : 200);
      },
    );
