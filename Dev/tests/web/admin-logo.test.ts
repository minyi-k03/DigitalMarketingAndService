import { describe, expect, it } from 'vitest';
import { checkLogoFile, describeLogoUploadError, LOGO_FILE_ACCEPT } from '../../src/web/admin/logo';

describe('로고 업로드 사전 검사 [T11] (서버가 최종 판단하고, 화면은 명백한 실수만 먼저 거른다)', () => {
  it.each(['image/png', 'image/jpeg', 'image/webp'])('%s는 통과한다', (type) => {
    expect(checkLogoFile({ type, size: 10_000 })).toBeNull();
  });

  it('허용하지 않는 형식은 안내 문구를 돌려준다', () => {
    expect(checkLogoFile({ type: 'image/svg+xml', size: 100 })).toBe(
      'PNG, JPEG, WebP 파일만 올릴 수 있어요.',
    );
    expect(checkLogoFile({ type: '', size: 100 })).toBe('PNG, JPEG, WebP 파일만 올릴 수 있어요.');
  });

  it('512KB를 넘으면 거르고, 정확히 512KB는 통과한다', () => {
    expect(checkLogoFile({ type: 'image/png', size: 512 * 1024 })).toBeNull();
    expect(checkLogoFile({ type: 'image/png', size: 512 * 1024 + 1 })).toBe(
      '파일이 너무 커요. 512KB 이하로 올려 주세요.',
    );
  });

  it('빈 파일은 거른다', () => {
    expect(checkLogoFile({ type: 'image/png', size: 0 })).toBe('빈 파일이에요.');
  });

  it('파일 선택창은 허용 형식만 보이게 한다', () => {
    expect(LOGO_FILE_ACCEPT).toBe('image/png,image/jpeg,image/webp');
  });
});

describe('로고 업로드 실패 안내 [T11]', () => {
  it('저장소가 없는 환경(503)은 준비 중이라고 알린다', () => {
    const failure = describeLogoUploadError({
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      title: 'x',
    });
    expect(failure.title).toBe('로고 저장소가 아직 준비되지 않았어요');
  });

  it('서버가 거절한 파일(400)은 파일 문제라고 알리고 서버 문구 대신 화면 문구를 쓴다', () => {
    const failure = describeLogoUploadError({
      status: 400,
      code: 'VALIDATION_FAILED',
      title: 'Validation failed',
      errors: [{ field: 'logo', message: 'PNG, JPEG, WebP 형식만 올릴 수 있습니다' }],
    });
    expect(failure.title).toBe('이 파일은 올릴 수 없어요');
    expect(failure.detail).toBe('PNG, JPEG, WebP 파일(512KB 이하)인지 확인해 주세요.');
  });

  it('다른 운영자가 먼저 바꿨으면(409) 화면이 최신 항목을 다시 불러오도록 stale로 알린다', () => {
    const failure = describeLogoUploadError({ status: 409, code: 'CONFLICT', title: 'Conflict' });
    expect(failure.stale).toBe(true);
  });

  it('그 밖의 실패(권한 등)는 관리 화면 공통 안내를 따른다', () => {
    expect(
      describeLogoUploadError({ status: 403, code: 'FORBIDDEN', title: 'Forbidden' }).title,
    ).toBe('운영자 권한이 필요해요');
  });
});
