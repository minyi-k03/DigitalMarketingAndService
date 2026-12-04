import type { MutationOptions, QueryClient } from '@tanstack/react-query';
import { ME_QUERY_KEY } from '../api/me-key';

// 본인 기록·개인정보·관리 데이터를 보여 주는 화면. 로그아웃한 뒤에도 남아 있으면 안 된다
const PRIVATE_SECTIONS = ['/me', '/trials', '/bridge', '/admin'];

/** 로그아웃한 뒤 옮겨 갈 경로. 비공개 화면이면 카탈로그 홈('/'), 공개 화면이면 그대로 둔다(`null`) */
export function pathAfterLogout(pathname: string): string | null {
  const isPrivate = PRIVATE_SECTIONS.some(
    (section) => pathname === section || pathname.startsWith(`${section}/`),
  );
  return isPrivate ? '/' : null;
}

// 누구에게나 같은 공개 데이터(카탈로그·라운지·피처드 슬롯)와 로그인 정보는 지우지 않는다
const KEPT_QUERY_ROOTS: ReadonlySet<unknown> = new Set([
  ME_QUERY_KEY[0],
  'catalog',
  'lounge',
  'featured-slots',
]);

/**
 * 로그아웃 뒤 캐시 정리 (SPEC §15). 로그인 정보는 지우지 않고 같은 자리에서 `null`로 바꾼다.
 * `clear()`로 지우면 이미 떠 있는 화면(라운지 인사 문구 등)이 지워진 옛 항목을 계속 보고 있어 갱신되지 않는다.
 * 그 밖의 비공개 캐시(내 체험·브릿지·관리·대안 추천 등)와 진행했던 요청 기록은 모두 지운다.
 */
export function resetQueriesAfterLogout(queryClient: QueryClient): void {
  queryClient.setQueryData(ME_QUERY_KEY, null);
  queryClient.removeQueries({ predicate: (query) => !KEPT_QUERY_ROOTS.has(query.queryKey[0]) });
  queryClient.getMutationCache().clear();
}

/**
 * 로그아웃 요청 설정. 기본값(`networkMode: 'online'`)은 오프라인이면 요청을 실패시키지 않고 멈춰 기다리므로
 * 버튼이 잠긴 채 안내가 뜨지 않는다. `'always'`로 바로 요청해 실패를 받는다.
 */
export function logoutMutationOptions({
  request,
  onLoggedOut,
}: {
  request: () => Promise<void>;
  onLoggedOut: () => void | Promise<void>;
}): MutationOptions<void, Error, void> {
  return { mutationFn: request, networkMode: 'always', onSuccess: onLoggedOut };
}
