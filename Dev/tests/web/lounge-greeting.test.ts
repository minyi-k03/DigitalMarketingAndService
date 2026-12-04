import { describe, expect, it } from 'vitest';
import { suggestionTitle } from '../../src/web/lounge/greeting';

describe('제휴 체험 소개 문구에 닉네임 붙이기 [S3][T60]', () => {
  it('닉네임이 있으면 "OO님, 이런 서비스는 어때요?"', () => {
    expect(suggestionTitle('민수')).toBe('민수님, 이런 서비스는 어때요?');
  });

  it('닉네임 앞뒤 공백은 지운다', () => {
    expect(suggestionTitle('  민수 ')).toBe('민수님, 이런 서비스는 어때요?');
  });

  it('닉네임이 없거나 비어 있으면(로그아웃·미설정) 이름 없이 묻는다', () => {
    expect(suggestionTitle(undefined)).toBe('이런 서비스는 어때요?');
    expect(suggestionTitle(null)).toBe('이런 서비스는 어때요?');
    expect(suggestionTitle('   ')).toBe('이런 서비스는 어때요?');
  });
});
