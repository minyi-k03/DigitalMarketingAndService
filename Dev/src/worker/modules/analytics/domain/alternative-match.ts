import type { components } from '../../../../shared/api-types';

type TrialStatus = components['schemas']['TrialStatus'];
type ExitReason = components['schemas']['ExitReason'];

/** 해지 확정 뒤 이 시간 안에서만 '직후'로 본다 (2026-12-03 사용자 결정, SPEC §11에는 시간 기준이 없다) */
export const TRIGGER_WINDOW_MS = 24 * 60 * 60 * 1000;
/** 사용자당 배너 노출 1회가 적용되는 기간 (SPEC §11) */
export const FREQUENCY_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/** 빈도 제한 기간의 시작 시각. 이 시각 이후(제외)의 배너 노출이 있으면 이미 본 것이다 */
export const frequencyWindowStart = (now: Date): Date =>
  new Date(now.getTime() - FREQUENCY_WINDOW_MS);

/**
 * 대안 매칭을 보일 수 있는 기록인가 (SPEC §11). 트리거는 `CANCELED_CONFIRMED`뿐이고 `CANCEL_ATTEMPTED`는 아니다.
 * 사유가 `SHORT_TERM_GOAL_MET`이면 제외한다. 시각은 UTC ISO 8601이다.
 */
export function isAlternativeMatchTrigger(
  trial: {
    status: TrialStatus;
    exitReason?: ExitReason | undefined;
    confirmedAt?: string | undefined;
  },
  now: Date,
): boolean {
  if (trial.status !== 'CANCELED_CONFIRMED') return false;
  if (trial.exitReason === undefined || trial.exitReason === 'SHORT_TERM_GOAL_MET') return false;
  if (trial.confirmedAt === undefined) return false;
  // 확정 시각이 현재보다 뒤면(음수 경과) 직후로 보지 않는다. 웹은 기기 시계 오차 때문에 하한을 두지 않는다
  const elapsed = now.getTime() - Date.parse(trial.confirmedAt);
  return elapsed >= 0 && elapsed <= TRIGGER_WINDOW_MS;
}

/**
 * 이 사용자에게 가장 오래전에 노출된(한 번도 노출되지 않았으면 가장 먼저) 후보를 고르고, 동률이면 무작위로 고른다
 * (SPEC §11 후보 선정 `[확정]`). `lastShownAt`은 사용자별 항목의 마지막 노출 시각(UTC ISO 8601)이다.
 */
export function selectCandidate<T extends { id: string }>(
  candidates: readonly T[],
  lastShownAt: ReadonlyMap<string, string>,
  random: () => number,
): T | undefined {
  // 한 번도 노출되지 않은 항목은 빈 문자열로 두어 어떤 시각보다 앞에 온다
  const keyOf = (item: T) => lastShownAt.get(item.id) ?? '';
  const oldest = candidates.reduce<string | undefined>(
    (min, item) => (min === undefined || keyOf(item) < min ? keyOf(item) : min),
    undefined,
  );
  const tied = candidates.filter((item) => keyOf(item) === oldest);
  return tied[Math.min(tied.length - 1, Math.floor(random() * tied.length))];
}
