import { describe, expect, it } from 'vitest';
import { monogramOf } from '../../src/web/catalog/monogram';

describe('서비스 로고 모노그램 글자 [T26][S2]', () => {
  it('일반 서비스는 이름 첫 글자를 쓴다', () => {
    expect(monogramOf('Netflix')).toBe('N');
    expect(monogramOf('쿠팡 와우')).toBe('쿠');
  });

  it('[시연용] 같은 대괄호 접두사는 건너뛰고 실제 서비스명 첫 글자를 쓴다', () => {
    expect(monogramOf('[시연용] 달빛 영상 스트리밍')).toBe('달');
    expect(monogramOf('[시연용]새싹 영어회화')).toBe('새');
    expect(monogramOf('[시연용][베타] 한입 도시락 구독')).toBe('한');
  });

  it("시연용 항목이 모두 같은 글자가 되지 않도록 단독 단어 '가상'도 건너뛴다", () => {
    expect(monogramOf('[시연용] 가상 어학클럽')).toBe('어');
    expect(monogramOf('[시연용] 가상 클라우드박스')).toBe('클');
    expect(monogramOf('[시연용] 가상 AI어시스트')).toBe('A');
  });

  it("'가상'으로 시작하는 한 단어 이름은 건너뛰지 않는다", () => {
    expect(monogramOf('가상현실월드')).toBe('가');
  });

  it('건너뛰고 나서 남는 글자가 없으면 원래 이름의 첫 글자로 돌아간다', () => {
    expect(monogramOf('[시연용]')).toBe('시');
    expect(monogramOf('   ')).toBe('');
  });

  it('이모지 같은 서로게이트 쌍도 한 글자로 센다', () => {
    expect(monogramOf('🍱 도시락')).toBe('🍱');
  });
});
