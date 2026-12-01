export const LOGO_TONES = ['sky', 'purple', 'teal', 'orange', 'green', 'pink'] as const;

export type LogoTone = (typeof LOGO_TONES)[number];

/** 로고 파일이 없는 서비스의 이니셜 타일에 일관된 스티커 팔레트 톤을 배정한다 (DESIGN-notion) */
export function logoTone(name: string): LogoTone {
  const normalized = name.trim().toLowerCase();
  if (normalized === '') return 'sky';
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return LOGO_TONES[(hash >>> 0) % LOGO_TONES.length] ?? 'sky';
}
