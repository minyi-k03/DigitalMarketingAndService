import { describe, expect, it } from 'vitest';
import { pathAfterLogout } from '../../src/web/app/logout';

describe('로그아웃 후 이동할 화면 [T25][SPEC §15]', () => {
  it('본인 기록을 보여 주는 화면에서는 카탈로그 홈으로 옮긴다', () => {
    expect(pathAfterLogout('/me')).toBe('/');
    expect(pathAfterLogout('/trials')).toBe('/');
    expect(pathAfterLogout('/trials/tr_1')).toBe('/');
    expect(pathAfterLogout('/trials/tr_1/refund-template')).toBe('/');
    expect(pathAfterLogout('/bridge/tr_1')).toBe('/');
    expect(pathAfterLogout('/admin')).toBe('/');
    expect(pathAfterLogout('/admin/churn')).toBe('/');
  });

  it('비로그인에도 열린 공개 화면에서는 그대로 둔다', () => {
    expect(pathAfterLogout('/')).toBeNull();
    expect(pathAfterLogout('/catalog/ci_1')).toBeNull();
    expect(pathAfterLogout('/lounge')).toBeNull();
    expect(pathAfterLogout('/student')).toBeNull();
  });

  it('이름만 비슷한 경로는 비공개 화면으로 보지 않는다', () => {
    expect(pathAfterLogout('/trialsx')).toBeNull();
    expect(pathAfterLogout('/media')).toBeNull();
  });
});
