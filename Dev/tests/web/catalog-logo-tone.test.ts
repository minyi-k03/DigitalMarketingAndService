import { describe, expect, it } from 'vitest';
import { LOGO_TONES, logoTone } from '../../src/web/catalog/logo-tone';

describe('서비스 로고 타일 색상 톤 [T26][T27][T28]', () => {
  it('같은 서비스 이름이면 언제나 같은 스티커 팔레트 톤을 반환한다', () => {
    const first = logoTone('Notion Plus');
    const second = logoTone('Notion Plus');
    expect(first).toBe(second);
    expect(LOGO_TONES).toContain(first);
  });

  it('앞뒤 공백과 대소문자가 달라도 같은 서비스면 같은 톤으로 묶인다', () => {
    expect(logoTone('  netflix  ')).toBe(logoTone('Netflix'));
  });

  it('빈 문자열이어도 기본 톤으로 안전하게 떨어진다', () => {
    expect(LOGO_TONES).toContain(logoTone(''));
    expect(LOGO_TONES).toContain(logoTone('   '));
  });

  it('서로 다른 대표 서비스들에 여러 톤을 고르게 배정한다', () => {
    const tones = new Set(
      ['Netflix', 'ChatGPT Plus', 'Notion Plus', 'Adobe CC', '쿠팡 와우', 'YouTube Premium'].map(
        logoTone,
      ),
    );
    expect(tones.size).toBeGreaterThanOrEqual(3);
  });
});
