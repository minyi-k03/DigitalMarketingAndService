import type { MiddlewareHandler } from 'hono';

/**
 * Worker가 직접 응답하는 경로(/api, /auth, /logos)의 기본 보안 응답 헤더.
 * 정적 자산(HTML·JS)은 Workers Assets가 직접 응답하므로 이 미들웨어를 거치지 않는다.
 * 헤더는 next() 전에 지정해 정상·오류·리다이렉트 응답 모두에 붙는다.
 */
export const securityHeaders = (): MiddlewareHandler => async (c, next) => {
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('X-Frame-Options', 'DENY');
  await next();
};
