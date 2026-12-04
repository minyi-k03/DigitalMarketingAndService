import { describe, expect, it } from 'vitest';
import {
  studentBenefitItems,
  type StudentBenefitCandidate,
} from '../../src/web/student/benefits';

const EDU = { description: '학생 인증 시 1년 무료', url: 'https://edu.example.com' };

function item(
  id: string,
  serviceCategory: StudentBenefitCandidate['serviceCategory'],
  options: {
    eduBenefit?: StudentBenefitCandidate['eduBenefit'];
    publicationStatus?: StudentBenefitCandidate['publicationStatus'];
    name?: string;
  } = {},
): StudentBenefitCandidate {
  return {
    id,
    name: options.name ?? id,
    serviceCategory,
    publicationStatus: options.publicationStatus ?? 'PUBLISHED',
    ...(options.eduBenefit !== undefined && { eduBenefit: options.eduBenefit }),
  };
}

describe('대학생 혜택 목록 [T64][S5][V-03]', () => {
  it('학생 혜택(eduBenefit)이 있는 항목만 남기고 서버가 준 순서를 지킨다', () => {
    const result = studentBenefitItems(
      [
        item('a', 'AI', { eduBenefit: EDU }),
        item('b', 'OTT'),
        item('c', 'CLOUD', { eduBenefit: EDU }),
      ],
      'ALL',
    );

    expect(result.map((i) => i.id)).toEqual(['a', 'c']);
  });

  it('분야를 고르면 그 분야의 혜택만 남긴다', () => {
    const result = studentBenefitItems(
      [
        item('a', 'AI', { eduBenefit: EDU }),
        item('b', 'CLOUD', { eduBenefit: EDU }),
        item('c', 'AI'),
      ],
      'AI',
    );

    expect(result.map((i) => i.id)).toEqual(['a']);
  });

  it('게시 중단 항목도 숨기지 않고 뒤로 보낸다 (D-13)', () => {
    const result = studentBenefitItems(
      [
        item('stopped', 'AI', { eduBenefit: EDU, publicationStatus: 'UNPUBLISHED' }),
        item('live', 'AI', { eduBenefit: EDU }),
      ],
      'ALL',
    );

    expect(result.map((i) => i.id)).toEqual(['live', 'stopped']);
  });

  it('분야를 고른 상태에서도 게시 중단 항목은 같은 분야 안에서 뒤로 간다', () => {
    const result = studentBenefitItems(
      [
        item('ai-stopped', 'AI', { eduBenefit: EDU, publicationStatus: 'UNPUBLISHED' }),
        item('cloud', 'CLOUD', { eduBenefit: EDU }),
        item('ai-live', 'AI', { eduBenefit: EDU }),
      ],
      'AI',
    );

    expect(result.map((i) => i.id)).toEqual(['ai-live', 'ai-stopped']);
  });

  it('혜택이 없는 게시 중단 항목은 목록에 나오지 않는다', () => {
    const result = studentBenefitItems(
      [
        item('stopped-no-benefit', 'AI', { publicationStatus: 'UNPUBLISHED' }),
        item('live', 'AI', { eduBenefit: EDU }),
      ],
      'ALL',
    );

    expect(result.map((i) => i.id)).toEqual(['live']);
  });

  it('혜택이 하나도 없으면 빈 목록을 돌려 준다', () => {
    expect(studentBenefitItems([item('a', 'AI'), item('b', 'OTT')], 'ALL')).toEqual([]);
  });
});
