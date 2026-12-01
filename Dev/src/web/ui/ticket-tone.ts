import type { TicketTone } from './ticket-types';
import styles from './ticket.module.css';

/** 스텁 성격에 맞는 티켓 클래스 */
export function ticketToneClass(tone: TicketTone): string {
  switch (tone) {
    case 'hot':
      return styles.hot ?? '';
    case 'alarm':
      return styles.alarm ?? '';
    case 'quiet':
      return styles.quiet ?? '';
    default:
      return '';
  }
}
