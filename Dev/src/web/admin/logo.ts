import type { ApiError } from '../api/response';
import { describeAdminError, type AdminFailure } from './admin-error';

/** 서버(`catalog` 모듈)의 로고 규칙과 같다. 서버가 최종 판단하고, 화면은 명백한 실수만 먼저 거른다 */
const MAX_LOGO_BYTES = 512 * 1024;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export const LOGO_FILE_ACCEPT = ALLOWED_TYPES.join(',');

/** 올리기 전 검사. 문제가 없으면 `null`, 있으면 화면에 보일 문구 */
export function checkLogoFile(file: { type: string; size: number }): string | null {
  if (!ALLOWED_TYPES.includes(file.type)) return 'PNG, JPEG, WebP 파일만 올릴 수 있어요.';
  if (file.size === 0) return '빈 파일이에요.';
  if (file.size > MAX_LOGO_BYTES) return '파일이 너무 커요. 512KB 이하로 올려 주세요.';
  return null;
}

/** 로고 업로드 실패 안내. 파일 문제(400)와 저장소 미설정(503)만 이 화면 고유 문구를 쓴다 */
export function describeLogoUploadError(error: ApiError): AdminFailure {
  const base = { fieldErrors: {}, stale: false };
  if (error.code === 'SERVICE_UNAVAILABLE') {
    return {
      ...base,
      title: '로고 저장소가 아직 준비되지 않았어요',
      detail: '이 환경에서는 로고를 올릴 수 없어요. 준비되면 다시 시도해 주세요.',
    };
  }
  if (error.code === 'VALIDATION_FAILED') {
    const reason = error.errors?.find((e) => e.field === 'logo')?.message;
    return {
      ...base,
      title: '이 파일은 올릴 수 없어요',
      detail: reason ?? 'PNG, JPEG, WebP 파일(512KB 이하)인지 확인해 주세요.',
    };
  }
  return describeAdminError(error);
}
