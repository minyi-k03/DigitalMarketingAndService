import { describe, expect, it } from 'vitest';
import { profileGreeting, profileInitial } from '../../src/web/app/profile';

describe('헤더 프로필 원 안의 글자 [T25]', () => {
  it('닉네임의 첫 글자를 쓴다', () => {
    expect(profileInitial('용민')).toBe('용');
    expect(profileInitial('  민수 ')).toBe('민');
  });

  it('영문은 대문자로 쓴다', () => {
    expect(profileInitial('minyi')).toBe('M');
  });

  it('이모지처럼 두 칸을 차지하는 글자도 깨지지 않게 한 글자로 자른다', () => {
    expect(profileInitial('🙂용민')).toBe('🙂');
  });

  it('닉네임이 없거나 비어 있으면 "회"를 쓴다', () => {
    expect(profileInitial(undefined)).toBe('회');
    expect(profileInitial(null)).toBe('회');
    expect(profileInitial('   ')).toBe('회');
  });
});

describe('프로필 메뉴 머리글 [T25]', () => {
  it('닉네임이 있으면 "OO님"', () => {
    expect(profileGreeting('용민')).toBe('용민님');
    expect(profileGreeting(' 용민 ')).toBe('용민님');
  });

  it('닉네임이 없으면 "회원님"', () => {
    expect(profileGreeting(undefined)).toBe('회원님');
    expect(profileGreeting('')).toBe('회원님');
  });
});
