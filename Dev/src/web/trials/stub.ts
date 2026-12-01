import type { components } from '../../shared/api-types';
import { won } from '../ui/money';
import type { TicketTone } from '../ui/ticket-types';
import { dDayUrgency } from './dday';
import { statusBadge } from './labels';

type TrialRecordView = components['schemas']['TrialRecordView'];

export type TrialStub = {
  /** 스텁에 크게 쓰는 글자 */
  label: string;
  /** 숫자 글꼴(Barlow Condensed)로 쓸지. 한글 문장이면 false */
  numeral: boolean;
  caption: string;
  /** hot: 마커 칠, alarm: 경보 글자, plain: 일반 스텁, quiet: 끝난 기록 */
  tone: TicketTone;
};

/**
 * 티켓 오른쪽 스텁에 넣을 내용 (DESIGN-ticket §7).
 * 서버의 `dDayLabel`(SPEC §13)을 그대로 쓰고, 표기가 없는 기록은 상태로 정한다.
 */
export function trialStub(
  record: Pick<TrialRecordView, 'status' | 'dDayLabel' | 'savedAmount'>,
): TrialStub {
  const { dDayLabel } = record;
  if (dDayLabel === 'D-Day') {
    return { label: 'D-Day', numeral: true, caption: '오늘이 안전 만료일', tone: 'hot' };
  }
  if (dDayLabel === '결제 예정일') {
    return { label: '오늘 결제', numeral: false, caption: '결제 예정일이에요', tone: 'alarm' };
  }
  if (dDayLabel) {
    return {
      label: dDayLabel,
      numeral: true,
      caption: '안전 만료까지',
      tone: dDayUrgency(dDayLabel) === 'normal' ? 'plain' : 'hot',
    };
  }

  switch (record.status) {
    case 'TRACKING':
    case 'CANCEL_ATTEMPTED':
    case 'MISSED_BILLED':
      return {
        label: '확인 필요',
        numeral: false,
        caption: '결제 예정일이 지났어요',
        tone: 'alarm',
      };
    case 'CANCELED_CONFIRMED':
      return {
        label: statusBadge(record.status).text,
        numeral: false,
        caption:
          record.savedAmount === null
            ? '안전 만료일 뒤 확정'
            : `${won(record.savedAmount)} 지켰어요`,
        tone: 'quiet',
      };
    default:
      return { label: statusBadge(record.status).text, numeral: false, caption: '', tone: 'quiet' };
  }
}
