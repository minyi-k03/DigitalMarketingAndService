/** 제휴 체험을 소개하는 제목. 닉네임이 있으면 이름을 붙이고, 없으면(로그아웃·미설정) 이름 없이 묻는다 */
export function suggestionTitle(nickname: string | null | undefined): string {
  const name = nickname?.trim();
  return name ? `${name}님, 이런 서비스는 어때요?` : '이런 서비스는 어때요?';
}

/** 제휴 체험이 광고임을 밝히는 한 줄. 라운지와 대안 매칭 배너에서 같이 쓴다 */
export const SPONSORED_NOTICE = '제휴사가 비용을 내고 소개하는 무료체험이에요.';
