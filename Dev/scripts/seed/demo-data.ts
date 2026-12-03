// 시연용 가상 데이터 (T35, implementation-plan §7.3). 실존 회사·서비스와 무관하며 모든 이름에 '시연용'을 넣는다.
// 해지·가입 주소는 example.com(예약 도메인)이라 눌러도 어디에도 연결되지 않는다.
import type { DemoPartner, DemoSponsoredTrial } from './seed-types.ts';

export const DEMO_PARTNERS: readonly DemoPartner[] = [
  { id: 'seed-partner-1', companyName: '[시연용] 가상 달빛미디어', contactEmail: 'demo-partner-1@example.com' },
  { id: 'seed-partner-2', companyName: '[시연용] 가상 새싹에듀', contactEmail: 'demo-partner-2@example.com' },
  { id: 'seed-partner-3', companyName: '[시연용] 가상 한입푸드', contactEmail: 'demo-partner-3@example.com' },
];

const BASE = {
  darkPatternScores: { menuDepth: 0, persuasionPopups: 0, forcedPcOrApp: 0 },
  escapePattern: 'DIRECT_LINK',
  accessRetentionPolicy: 'RETAIN_UNTIL_END',
  supportContact: { url: 'https://example.com/demo/support' },
} as const;

/**
 * 제휴 체험 4개. 게시 시각이 서로 다르므로 라운지는 위에서부터 최근 게시 순이다.
 * 슬롯 1·2·3번은 앞의 세 개이고, 네 번째는 슬롯에 오르지 않는다(최대 3개).
 * 분야는 N5 대상 서비스의 분야(OTT·LEARNING·DELIVERY)와 맞춰 대안 매칭·분야 평균을 시연할 수 있게 했다.
 */
export const DEMO_SPONSORED_TRIALS: readonly DemoSponsoredTrial[] = [
  {
    ...BASE,
    seedKey: 'sponsored-streaming',
    name: '[시연용] 달빛 영상 스트리밍',
    ownerPartnerId: 'seed-partner-1',
    signupUrl: 'https://example.com/demo/signup/streaming',
    serviceCategory: 'OTT',
    monthlyPrice: 7900,
    defaultTrialDays: 14,
    isGlobalTimeZoneBufferRequired: false,
    escapeGuideSteps: ['설정에서 멤버십을 연다', '해지하기를 누른다'],
    escapeLink: 'https://example.com/demo/cancel/streaming',
    publishedDaysAgo: 1,
    featuredOrder: 1,
  },
  {
    ...BASE,
    seedKey: 'sponsored-english',
    name: '[시연용] 새싹 영어회화',
    ownerPartnerId: 'seed-partner-2',
    signupUrl: 'https://example.com/demo/signup/english',
    serviceCategory: 'LEARNING',
    monthlyPrice: 12900,
    defaultTrialDays: 7,
    isGlobalTimeZoneBufferRequired: false,
    darkPatternScores: { menuDepth: 1, persuasionPopups: 1, forcedPcOrApp: 0 },
    escapeGuideSteps: ['마이페이지에서 구독 관리를 연다', '구독 해지를 누른다'],
    escapeLink: 'https://example.com/demo/cancel/english',
    publishedDaysAgo: 2,
    featuredOrder: 2,
  },
  {
    ...BASE,
    seedKey: 'sponsored-lunchbox',
    name: '[시연용] 한입 도시락 구독',
    ownerPartnerId: 'seed-partner-3',
    signupUrl: 'https://example.com/demo/signup/lunchbox',
    serviceCategory: 'DELIVERY',
    monthlyPrice: 9900,
    defaultTrialDays: 30,
    isGlobalTimeZoneBufferRequired: false,
    darkPatternScores: { menuDepth: 1, persuasionPopups: 0, forcedPcOrApp: 0 },
    escapeGuideSteps: ['내 정보에서 정기배송을 연다', '정기배송 해지를 누른다'],
    escapeLink: 'https://example.com/demo/cancel/lunchbox',
    publishedDaysAgo: 3,
    featuredOrder: 3,
  },
  {
    ...BASE,
    seedKey: 'sponsored-music',
    name: '[시연용] 달빛 음악 라이브러리',
    ownerPartnerId: 'seed-partner-1',
    signupUrl: 'https://example.com/demo/signup/music',
    serviceCategory: 'OTT',
    monthlyPrice: 5900,
    defaultTrialDays: 14,
    isGlobalTimeZoneBufferRequired: true,
    darkPatternScores: { menuDepth: 2, persuasionPopups: 2, forcedPcOrApp: 0 },
    escapeGuideSteps: ['설정에서 이용권을 연다', '이용권 해지를 누른다', '사유를 고르고 해지를 확정한다'],
    escapeLink: 'https://example.com/demo/cancel/music',
    publishedDaysAgo: 5,
  },
];
