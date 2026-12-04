// 본인 기록·개인정보·관리 데이터를 보여 주는 화면. 로그아웃한 뒤에도 남아 있으면 안 된다
const PRIVATE_SECTIONS = ['/me', '/trials', '/bridge', '/admin'];

/** 로그아웃한 뒤 옮겨 갈 경로. 비공개 화면이면 카탈로그 홈('/'), 공개 화면이면 그대로 둔다(`null`) */
export function pathAfterLogout(pathname: string): string | null {
  const isPrivate = PRIVATE_SECTIONS.some(
    (section) => pathname === section || pathname.startsWith(`${section}/`),
  );
  return isPrivate ? '/' : null;
}
