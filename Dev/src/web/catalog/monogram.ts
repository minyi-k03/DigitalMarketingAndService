/**
 * 로고 파일이 없을 때 타일에 보일 한 글자(모노그램)를 고른다.
 * 이름 앞의 `[시연용]` 같은 대괄호 접두사와, 시연 데이터의 가상 서비스 표시인 단독 단어 `가상`은
 * 건너뛴다. 이를 건너뛰지 않으면 시연 항목이 모두 `[`나 `가` 타일이 되어 서로 구분되지 않는다.
 * 건너뛴 뒤 남는 글자가 없으면 원래 이름의 첫 글자를 쓴다.
 */
export function monogramOf(name: string): string {
  const trimmed = name.trim();
  const core = trimmed
    .replace(/^(?:\[[^\]]*\]\s*)+/, '')
    .replace(/^가상\s+/, '')
    .trim();
  return firstChar(core) || firstChar(trimmed.replace(/^\[|\]$/g, ''));
}

/** UTF-16 서로게이트 쌍(이모지 등)을 쪼개지 않고 첫 글자를 돌려준다 */
function firstChar(text: string): string {
  return Array.from(text)[0] ?? '';
}
