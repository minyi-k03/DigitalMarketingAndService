const FALLBACK_INITIAL = '회';

/** 헤더 프로필 원 안의 글자. 닉네임 첫 글자(이모지도 한 글자로), 영문은 대문자, 없으면 '회' */
export function profileInitial(nickname: string | null | undefined): string {
  const first = Array.from(nickname?.trim() ?? '')[0];
  return first ? first.toUpperCase() : FALLBACK_INITIAL;
}

/** 프로필 메뉴 맨 위 호칭. 닉네임이 없으면 '회원님' */
export function profileGreeting(nickname: string | null | undefined): string {
  const name = nickname?.trim();
  return `${name || '회원'}님`;
}
