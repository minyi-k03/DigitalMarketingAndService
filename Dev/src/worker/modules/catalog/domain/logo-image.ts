/** 로고 파일 규칙 (SPEC §2, T11): PNG·JPEG·WebP만, 512KB 이하 */
export const MAX_LOGO_BYTES = 512 * 1024;

export interface LogoImageType {
  contentType: 'image/png' | 'image/jpeg' | 'image/webp';
  extension: 'png' | 'jpg' | 'webp';
}

const startsWith = (bytes: Uint8Array, at: number, expected: readonly number[]) =>
  expected.every((value, i) => bytes[at + i] === value);

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];
const RIFF = [0x52, 0x49, 0x46, 0x46];
const WEBP = [0x57, 0x45, 0x42, 0x50];

/**
 * 파일 앞부분(매직 바이트)으로 실제 형식을 판별한다. 확장자나 클라이언트가 보낸 Content-Type은 믿지 않는다.
 * 허용하지 않는 형식이면 `null`이다(SVG는 스크립트를 담을 수 있어 허용하지 않는다).
 */
export function detectLogoImageType(bytes: Uint8Array): LogoImageType | null {
  if (startsWith(bytes, 0, PNG_SIGNATURE)) return { contentType: 'image/png', extension: 'png' };
  if (startsWith(bytes, 0, JPEG_SIGNATURE)) return { contentType: 'image/jpeg', extension: 'jpg' };
  if (startsWith(bytes, 0, RIFF) && startsWith(bytes, 8, WEBP)) {
    return { contentType: 'image/webp', extension: 'webp' };
  }
  return null;
}
