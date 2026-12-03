import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../app-env';
import type { AppDeps } from '../deps';
import { validateQuery } from '../validate';

// api/openapi.yaml GET /api/admin/churn-report. 권한(OPERATOR+)은 app.ts의 /api/admin/* 가드가 건다.
// 월 형식의 최종 검사는 analytics 모듈이 한다
const reportQuery = z.object({
  catalogItemId: z.string().min(1),
  month: z.string().min(1),
});

export const adminChurnRoutes = ({ analytics }: Pick<AppDeps, 'analytics'>) =>
  new Hono<AppEnv>().get('/api/admin/churn-report', validateQuery(reportQuery), async (c) => {
    const { catalogItemId, month } = c.req.valid('query');
    const report = await analytics.getChurnSummary(catalogItemId, month);
    // 발표 중 투표가 다시 조회했을 때 바로 반영되도록 중간 캐시를 막는다
    c.header('Cache-Control', 'no-store');
    return c.json(report);
  });
