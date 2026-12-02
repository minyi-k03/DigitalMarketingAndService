import { Hono } from 'hono';
import { z } from 'zod';
import { FEATURED_SLOT_COUNT } from '../../modules/catalog';
import type { AppEnv } from '../app-env';
import type { AppDeps } from '../deps';
import { validateJson } from '../validate';

// api/openapi.yaml PUT /api/admin/featured-slots. 권한(OPERATOR+)은 app.ts의 /api/admin/* 가드가 건다
const featuredSlotsBody = z.strictObject({
  catalogItemIds: z.array(z.string().min(1)).max(FEATURED_SLOT_COUNT),
});

export const adminFeaturedRoutes = ({ catalog }: Pick<AppDeps, 'catalog'>) =>
  new Hono<AppEnv>().put('/api/admin/featured-slots', validateJson(featuredSlotsBody), async (c) =>
    c.json({
      items: await catalog.setFeaturedSlots(c.get('user'), c.req.valid('json').catalogItemIds),
    }),
  );
