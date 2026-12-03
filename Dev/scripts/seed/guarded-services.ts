// N5에서 직접 확인한 GuardedService 해지 경로 (T35).
//
// 이 배열에는 `docs/n5-cancel-path-verification.md`의 기록표에서 사람이 해지 화면을 따라가 확인한 서비스만 넣는다.
// 확인하지 않은 값, 웹 검색 초안(`n5-web-draft.md`)의 값, 추정값은 넣지 않는다(`implementation-plan.md` §7.3).
// 칸 이름은 기록표와 `api/openapi.yaml`의 `CatalogItemInput`이 같다. 채우면 `npm test`가 값을 검증한다.
//
// 예시(주석을 풀고 값을 확인한 것으로 바꿔 쓴다):
//
// {
//   seedKey: 'youtube-premium',            // 영문 소문자·숫자·하이픈. 시드 ID가 된다
//   name: '…',
//   serviceCategory: 'BIGTECH',
//   monthlyPrice: 0,                       // 원, 정수
//   defaultTrialDays: 30,                  // 1~365
//   isGlobalTimeZoneBufferRequired: true,
//   darkPatternScores: { menuDepth: 0, persuasionPopups: 0, forcedPcOrApp: 0 },
//   escapePattern: 'DIRECT_LINK',          // PC_OR_APP_FORCED이면 forcedChannel 필수(APP이면 escapeLinkFallbackUrl도)
//   escapeGuideSteps: ['…', '…'],          // 1~3단계
//   escapeLink: 'https://…',
//   accessRetentionPolicy: 'RETAIN_UNTIL_END',
//   supportContact: { url: 'https://…' },  // email·url 중 하나 이상
//   lastVerifiedAt: '2026-11-28',          // 직접 확인한 날짜(KST)
// },
import type { GuardedServiceSeed } from './seed-types.ts';

export const GUARDED_SERVICES: readonly GuardedServiceSeed[] = [];
