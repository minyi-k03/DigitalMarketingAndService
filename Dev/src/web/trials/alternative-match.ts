import type { QueryClient } from '@tanstack/react-query';
import type { components } from '../../shared/api-types';

type TrialRecordView = components['schemas']['TrialRecordView'];

/** 기록별 대안 매칭 배너 결과의 캐시 키 */
export const alternativeMatchQueryKey = (trialRecordId: string) =>
  ['alternative-match', trialRecordId] as const;

/**
 * 배너를 닫는다. 결과 캐시를 `null`(배너 없음)로 바꿔 두어, 목록에 갔다가 같은 화면으로 돌아와도 다시 보이지 않는다.
 * 결과는 다시 요청하지 않으므로(`staleTime: Infinity`) 이 세션 동안 닫힌 채로 남는다.
 */
export function dismissAlternativeMatch(queryClient: QueryClient, trialRecordId: string): void {
  queryClient.setQueryData(alternativeMatchQueryKey(trialRecordId), null);
}

/** 해지 확정 뒤 이 시간 안에서만 대안 매칭 배너를 요청한다. 서버 규칙과 같다(SPEC §11, T62) */
const TRIGGER_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * 이 기록 화면에서 대안 매칭 배너를 요청할지 정한다. 서버가 최종 판정하므로(7일 1회, 후보 유무) 여기서는
 * 명백히 대상이 아닌 기록만 걸러 불필요한 요청을 줄인다. 기기 시계가 서버보다 늦을 수 있어 확정 시각이
 * 미래로 보여도 요청한다(서버는 음수 경과를 거부한다).
 */
export function shouldRequestAlternativeMatch(
  record: Pick<TrialRecordView, 'status' | 'exitReason' | 'confirmedAt'>,
  now: Date,
): boolean {
  if (record.status !== 'CANCELED_CONFIRMED') return false;
  if (record.exitReason === undefined || record.exitReason === 'SHORT_TERM_GOAL_MET') return false;
  if (record.confirmedAt === undefined) return false;
  return now.getTime() - Date.parse(record.confirmedAt) <= TRIGGER_WINDOW_MS;
}
